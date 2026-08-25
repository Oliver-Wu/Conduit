"""测试计划 / 用例目录 / 计划-用例分配 序列化器。"""
from rest_framework import serializers

from plane.testmanagement.models import PlanCase, TestPlan, TestSuiteFolder
from plane.testmanagement.serializers.case import TestCaseSerializer


class PlanCaseSerializer(serializers.ModelSerializer):
    """计划-用例分配序列化器（含嵌套用例详情与最新执行）。"""

    case = TestCaseSerializer(read_only=True)
    latest_execution = serializers.SerializerMethodField()

    class Meta:
        """元信息。"""

        model = PlanCase
        fields = (
            "id",
            "plan_id",
            "case_id",
            "added_by",
            "assigned_to",
            "sort_order",
            "created_at",
            "case",
            "latest_execution",
        )
        read_only_fields = (
            "id",
            "plan_id",
            "case_id",
            "added_by",
            "created_at",
            "case",
        )
        extra_kwargs = {
            "assigned_to": {"required": False, "allow_null": True},
            "sort_order": {"required": False},
        }

    def get_latest_execution(self, obj: PlanCase) -> dict | None:
        """返回该 (plan, case) 的最新一条执行摘要。

        优先读取视图预载的 context["latest_by_case"]（避免 N+1）；
        未预载时回退到实时查询。

        Args:
            obj: PlanCase 实例。

        Returns:
            dict | None: {result, executed_at, executed_by_id, comment}。
        """
        cache = self.context.get("latest_by_case")
        if cache is not None:
            execution = cache.get(str(obj.case_id))
        else:
            execution = (
                obj.plan.executions.filter(case_id=obj.case_id)
                .order_by("-created_at")
                .first()
            )
        if execution is None:
            return None
        return {
            "result": execution.result,
            "executed_at": execution.executed_at.isoformat()
            if execution.executed_at
            else None,
            "executed_by_id": str(execution.executed_by_id)
            if execution.executed_by_id
            else None,
            "comment": execution.comment,
            "execution_id": str(execution.id),
        }


class TestPlanSerializer(serializers.ModelSerializer):
    """测试计划序列化器（v2：实时计算分配/执行/进度，废弃手动 progress）。"""

    owner_email = serializers.CharField(
        source="owner.email", read_only=True, default=""
    )
    assigned_count = serializers.SerializerMethodField()
    executed_count = serializers.SerializerMethodField()
    progress = serializers.SerializerMethodField()

    class Meta:
        """元信息。"""

        model = TestPlan
        fields = (
            "id",
            "project",
            "name",
            "description",
            "start_date",
            "end_date",
            "owner",
            "owner_email",
            "cycle",
            "module",
            "progress",
            "assigned_count",
            "executed_count",
            "created_at",
            "updated_at",
            "tenant_id",
        )
        read_only_fields = (
            "id",
            "created_at",
            "updated_at",
            "tenant_id",
            "owner_email",
            "assigned_count",
            "executed_count",
        )
        extra_kwargs = {
            "project": {"required": False, "allow_null": True},
            "owner": {"required": False, "allow_null": True},
            "cycle": {"required": False, "allow_null": True},
            "module": {"required": False, "allow_null": True},
        }

    def get_assigned_count(self, obj: TestPlan) -> int:
        """已分配用例数（PlanCase 数，口径分母）。"""
        return PlanCase.objects.filter(plan=obj).count()

    def get_executed_count(self, obj: TestPlan) -> int:
        """已分配用例中有最新执行的去重用例数。"""
        assigned_ids = set(
            PlanCase.objects.filter(plan=obj).values_list("case_id", flat=True)
        )
        if not assigned_ids:
            return 0
        return (
            obj.executions.filter(case_id__in=assigned_ids)
            .values("case_id")
            .distinct()
            .count()
        )

    def get_progress(self, obj: TestPlan) -> float:
        """进度 = 已执行 / 已分配 * 100（实时计算）。"""
        assigned = PlanCase.objects.filter(plan=obj).count()
        if not assigned:
            return 0.0
        assigned_ids = set(
            PlanCase.objects.filter(plan=obj).values_list("case_id", flat=True)
        )
        executed = (
            obj.executions.filter(case_id__in=assigned_ids)
            .values("case_id")
            .distinct()
            .count()
        )
        return round(executed / assigned * 100, 2)


class TestSuiteFolderSerializer(serializers.ModelSerializer):
    """用例目录序列化器。"""

    children = serializers.SerializerMethodField()

    class Meta:
        """元信息。"""

        model = TestSuiteFolder
        fields = (
            "id",
            "project",
            "parent",
            "name",
            "tenant_id",
            "children",
            "created_at",
        )
        read_only_fields = ("id", "tenant_id", "created_at")

    def get_children(self, obj: TestSuiteFolder) -> list:
        """递归序列化子目录（浅一层，避免无限展开）。"""
        if not obj.children.exists():
            return []
        return TestSuiteFolderSerializer(obj.children.all(), many=True).data
