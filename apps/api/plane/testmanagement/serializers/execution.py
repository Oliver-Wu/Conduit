"""测试执行 / 批量执行 序列化器。"""
from rest_framework import serializers

from plane.testmanagement.models import TestExecution, TestPlan, TestCase


class TestExecutionSerializer(serializers.ModelSerializer):
    """测试执行序列化器（输入输出使用 plan_id / case_id / linked_issue_id）。

    修复说明（QA P0-1）：plan_id / case_id 由 UUIDField 改为 PrimaryKeyRelatedField，
    将 body 中的 UUID 字符串解析为模型实例后再赋给 FK，避免
    `Cannot assign "UUID(...)": "TestExecution.plan" must be a "TestPlan" instance`。
    plan 由 URL 的 test-plans/{id}/executions/ 注入（视图写入 plan_id），
    因此 plan_id 允许缺省；case_id 来自 body，必填。
    """

    plan_id = serializers.PrimaryKeyRelatedField(
        source="plan",
        queryset=TestPlan.objects.all(),
        required=False,
        allow_null=True,
    )
    case_id = serializers.PrimaryKeyRelatedField(
        source="case",
        queryset=TestCase.objects.all(),
        required=True,
    )
    linked_issue_id = serializers.PrimaryKeyRelatedField(
        source="linked_issue",
        read_only=True,
    )

    class Meta:
        """元信息。"""

        model = TestExecution
        fields = (
            "id",
            "plan_id",
            "case_id",
            "executed_by",
            "result",
            "comment",
            "linked_issue_id",
            "created_at",
            "updated_at",
            "tenant_id",
            "executed_at",
        )
        read_only_fields = (
            "id",
            "created_at",
            "updated_at",
            "tenant_id",
            "executed_at",
            "executed_by",
        )


class TestExecutionBulkSerializer(serializers.Serializer):
    """批量执行（一次计划下记录多条用例结果）。"""

    executions = TestExecutionSerializer(many=True, required=True)

    def validate_executions(self, value) -> list:
        """至少一条执行记录。"""
        if not value:
            raise serializers.ValidationError("executions 不能为空")
        return value
