"""测试报告 视图（v2.1：新增生成 + 删除）。"""
from rest_framework import status
from rest_framework.response import Response

from plane.testmanagement.models import TestPlan, TestReport
from plane.testmanagement.serializers import TestReportSerializer
from plane.testmanagement.services.report_generator import ReportGenerator
from plane.testmanagement.views.base import ProjectScopedViewSet


def _as_bool(value, default: bool = True) -> bool:
    """将请求参数安全转为 bool（兼容 JSON bool / 字符串 / None）。

    Args:
        value: 请求中的原始值。
        default: 缺省值。

    Returns:
        bool
    """
    if isinstance(value, bool):
        return value
    if value is None:
        return default
    return str(value).strip().lower() in ("true", "1", "yes", "on")


class TestReportViewSet(ProjectScopedViewSet):
    """测试报告视图：列表/详情（聚合快照）+ v2.1 生成/删除。

    - list/retrieve：项目成员可读（含 GUEST，只读列表/详情/PDF）；
    - create：手动生成命名快照，ADMIN/MEMBER；
    - destroy：物理删除快照，ADMIN/MEMBER。
    """

    model = TestReport
    serializer_class = TestReportSerializer

    def get_queryset(self):
        """按项目过滤（经 plan 关联），支持 ?plan= 过滤快照历史。"""
        qs = TestReport.objects.filter(
            plan__project_id=self.kwargs.get("project_id")
        )
        plan = self.request.query_params.get("plan")
        if plan:
            qs = qs.filter(plan_id=plan)
        return qs

    def create(self, request, *args, **kwargs):
        """手动生成命名报告快照（POST test-reports/）。

        返回 201 完整快照；plan 不存在/不属于项目返回 404；
        命名缺省使用默认名 ``{plan.name} {YYYY-MM-DD HH:mm} 报告``。

        v2.1 硬约束：不走 30 分钟去重窗口（每次新建一行）。
        """
        project_id = self.kwargs.get("project_id")
        plan_id = request.data.get("plan_id")
        plan = TestPlan.objects.filter(project_id=project_id, pk=plan_id).first()
        if plan is None:
            return Response(
                {"detail": "计划不存在或不属于当前项目"},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            report = ReportGenerator(plan).generate_named_snapshot(
                user=request.user,
                name=str(request.data.get("name", "") or ""),
                remark=str(request.data.get("remark", "") or ""),
                include_trend=_as_bool(request.data.get("include_trend"), True),
                include_pdf=_as_bool(request.data.get("include_pdf"), False),
            )
        except Exception as exc:  # pragma: no cover
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            TestReportSerializer(report).data,
            status=status.HTTP_201_CREATED,
        )

    def perform_destroy(self, instance):
        """物理删除快照（v2.1 客户确认决策 3）。

        不触发软删异步任务；硬删后 all_objects 亦不可见。
        """
        instance.delete(soft=False)
