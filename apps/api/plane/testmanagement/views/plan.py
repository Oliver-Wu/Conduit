"""测试计划 / 用例目录 / 计划-用例分配 视图。"""
import logging

from django.conf import settings
from django.db.models import Max
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from plane.testmanagement.models import PlanCase, TestCase, TestExecution, TestPlan, TestSuiteFolder
from plane.testmanagement.serializers import (
    PlanCaseSerializer,
    TestExecutionSerializer,
    TestPlanSerializer,
    TestSuiteFolderSerializer,
)
from plane.testmanagement.services.report_generator import ReportGenerator
from plane.testmanagement.views.base import ProjectScopedViewSet

logger = logging.getLogger("plane.testmanagement")


class TestPlanViewSet(ProjectScopedViewSet):
    """测试计划视图集：列表/创建/详情/改/删 + 分配/执行/报告/覆盖度子路由。"""

    model = TestPlan
    serializer_class = TestPlanSerializer

    @action(detail=True, methods=["get", "post"], url_path="cases")
    def cases(self, request, slug=None, project_id=None, pk=None):
        """GET 计划已分配用例列表；POST 批量分配用例（幂等）。

        POST body: {case_ids: [uuid, ...], assigned_to?: uuid}
        - 校验用例属于当前项目；
        - (plan, case) 已存在有效分配则跳过；软删后重新分配则恢复。
        """
        plan = self.get_object()
        if request.method == "GET":
            qs = PlanCase.objects.filter(plan=plan).select_related(
                "case", "assigned_to"
            )
            q = request.query_params.get("q")
            if q:
                qs = qs.filter(case__title__icontains=q)
            # 预载每用例最新执行，避免序列化 N+1
            latest_by_case: dict = {}
            for execution in TestExecution.objects.filter(plan=plan).order_by(
                "created_at"
            ):
                latest_by_case[str(execution.case_id)] = execution
            return Response(
                PlanCaseSerializer(
                    qs,
                    many=True,
                    context={"request": request, "latest_by_case": latest_by_case},
                ).data
            )

        case_ids = request.data.get("case_ids") or []
        assigned_to = request.data.get("assigned_to")
        if not isinstance(case_ids, list) or not case_ids:
            return Response(
                {"detail": "case_ids 不能为空，且必须为数组"}, status=status.HTTP_400_BAD_REQUEST
            )

        cases = TestCase.objects.filter(project_id=project_id, id__in=case_ids)
        found = set(str(case.id) for case in cases)
        missing = [str(cid) for cid in case_ids if str(cid) not in found]
        if missing:
            return Response(
                {"detail": f"以下用例不存在或不属于当前项目: {missing}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        base_order = (
            PlanCase.objects.filter(plan=plan).aggregate(max_order=Max("sort_order"))[
                "max_order"
            ]
            or 0
        )

        created: list = []
        for idx, case_id in enumerate(case_ids):
            existing = PlanCase.all_objects.filter(plan=plan, case_id=case_id).first()
            if existing is not None:
                if existing.deleted_at is None:
                    # 已存在有效分配：幂等跳过
                    continue
                # 软删后重新分配：恢复原记录（唯一约束仍占用 (plan, case)）
                existing.deleted_at = None
                existing.updated_by = request.user
                if assigned_to:
                    existing.assigned_to_id = assigned_to
                existing.save(
                    update_fields=[
                        "deleted_at",
                        "updated_by",
                        "assigned_to",
                        "updated_at",
                    ]
                )
                created.append(existing)
                continue
            plan_case = PlanCase.objects.create(
                plan=plan,
                case_id=case_id,
                added_by=request.user,
                assigned_to_id=assigned_to or None,
                sort_order=base_order + idx,
                tenant_id=settings.DEFAULT_TENANT_ID,
            )
            created.append(plan_case)

        return Response(
            PlanCaseSerializer(created, many=True, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @action(
        detail=True,
        methods=["patch", "delete"],
        url_path=r"cases/(?P<case_pk>[^/.]+)",
    )
    def case_detail(self, request, slug=None, project_id=None, pk=None, case_pk=None):
        """PATCH 更新分配（assigned_to / sort_order）；DELETE 移除分配（软删，不动执行历史）。"""
        plan = self.get_object()
        plan_case = PlanCase.objects.filter(plan=plan, pk=case_pk).first()
        if plan_case is None:
            return Response(
                {"detail": "分配记录不存在"}, status=status.HTTP_404_NOT_FOUND
            )

        if request.method == "DELETE":
            plan_case.delete()  # 软删除，不影响 TestExecution 历史
            return Response(status=status.HTTP_204_NO_CONTENT)

        assigned_to = request.data.get("assigned_to")
        sort_order = request.data.get("sort_order")
        if assigned_to is not None:
            plan_case.assigned_to_id = assigned_to
        if sort_order is not None:
            plan_case.sort_order = int(sort_order)
        plan_case.updated_by = request.user
        plan_case.save()
        return Response(
            PlanCaseSerializer(plan_case, context={"request": request}).data
        )

    @action(detail=True, methods=["get", "post"], url_path="executions")
    def executions(self, request, slug=None, project_id=None, pk=None):
        """GET 列出计划下执行（可按 case_id/executed_by/result 过滤）；
        POST 记录用例执行结果（单条或批量），成功后自动落报告快照。

        POST body: {plan_id, case_id, result, comment?} 或
        {executions: [{case_id, result, comment?}, ...]} 批量。
        """
        plan = self.get_object()
        if request.method == "GET":
            qs = TestExecution.objects.filter(plan=plan)
            case_id = request.query_params.get("case_id")
            executed_by = request.query_params.get("executed_by")
            result = request.query_params.get("result")
            if case_id:
                qs = qs.filter(case_id=case_id)
            if executed_by:
                qs = qs.filter(executed_by_id=executed_by)
            if result:
                qs = qs.filter(result=result)
            return Response(TestExecutionSerializer(qs, many=True).data)

        payload = request.data
        items = payload.get("executions") if isinstance(payload, dict) else None
        if items is None:
            items = [payload]
        if not isinstance(items, list) or not items:
            return Response(
                {"detail": "executions 不能为空"}, status=status.HTTP_400_BAD_REQUEST
            )

        # 校验用例属于当前项目，避免跨项目污染
        case_ids = [str(item.get("case_id")) for item in items if item.get("case_id")]
        valid_case_ids = {
            str(cid)
            for cid in TestCase.objects.filter(
                project_id=project_id, id__in=case_ids
            ).values_list("id", flat=True)
        }
        for item in items:
            if str(item.get("case_id")) not in valid_case_ids:
                return Response(
                    {"detail": f"用例 {item.get('case_id')} 不存在或不属于当前项目"},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        created = []
        for item in items:
            item = dict(item)
            item["plan_id"] = str(plan.id)
            ser = TestExecutionSerializer(data=item)
            ser.is_valid(raise_exception=True)
            # 执行记录通过计划间接关联项目，无需/不可直接写 project_id
            ser.save(
                tenant_id=settings.DEFAULT_TENANT_ID,
                executed_by=request.user,
            )
            created.append(ser.data)

        # 触发点 A：批量提交成功后自动落报告快照
        try:
            ReportGenerator(plan).snapshot(user=request.user)
        except Exception:
            # 快照失败不应阻断执行提交主流程（审计友好）
            logger.warning("执行提交后落报告快照失败", exc_info=True)

        return Response(created, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="report")
    def report(self, request, slug=None, project_id=None, pk=None):
        """聚合通过率/明细（JSON）。v2 口径 + distributions + 快照趋势。"""
        plan = self.get_object()
        metrics = ReportGenerator(plan).aggregate()
        return Response(metrics)

    @action(detail=True, methods=["get"], url_path="report/pdf")
    def report_pdf(self, request, slug=None, project_id=None, pk=None):
        """生成并下载 PDF，返回 pdf_url（触发点 B：生成后落快照）。"""
        plan = self.get_object()
        url = ReportGenerator(plan).build_pdf(user=request.user)
        return Response({"pdf_url": url})

    @action(detail=True, methods=["get"], url_path="coverage")
    def coverage(self, request, slug=None, project_id=None, pk=None):
        """按 module 聚合覆盖度（P1）：[{module_id, module_name, total, executed, pass_rate}]。"""
        plan = self.get_object()
        return Response(ReportGenerator(plan).coverage_by_module())


class TestSuiteFolderViewSet(ProjectScopedViewSet):
    """用例分组目录视图集。"""

    model = TestSuiteFolder
    serializer_class = TestSuiteFolderSerializer
