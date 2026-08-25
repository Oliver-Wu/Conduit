"""测试报告 序列化器。"""
from rest_framework import serializers

from plane.testmanagement.models import TestReport


class TestReportSerializer(serializers.ModelSerializer):
    """测试报告完整序列化器（v2.1：含 name/remark/include_trend + 显示名回退）。

    v2.1 变更：
    - 取消 ``fields = "__all__"``（DRF 不允许与附加只读字段混用），改为显式字段列表
      （模型全部字段 + 附加只读字段）；
    - 新增可写字段 name / remark / include_trend；
    - 新增只读字段 display_name（旧数据 name 为空时回退 plan.name + generated_at）、
      plan_name / generated_by_email（列表列直接展示，避免前端二次映射）。
    """

    # 可写字段（v2.1）
    name = serializers.CharField(required=False, allow_blank=True, max_length=255)
    remark = serializers.CharField(required=False, allow_blank=True)
    include_trend = serializers.BooleanField(required=False, default=True)
    # 只读展示字段
    display_name = serializers.SerializerMethodField()
    plan_name = serializers.CharField(source="plan.name", read_only=True, default="")
    generated_by_email = serializers.CharField(
        source="generated_by.email", read_only=True, default=""
    )

    class Meta:
        """元信息。"""

        model = TestReport
        fields = [f.name for f in TestReport._meta.fields] + [
            "display_name",
            "plan_name",
            "generated_by_email",
        ]
        read_only_fields = (
            "id",
            "tenant_id",
            "generated_at",
            "generated_by",
            "created_at",
            "updated_at",
            "distributions",
            "display_name",
            "plan_name",
            "generated_by_email",
        )

    def get_display_name(self, obj: TestReport) -> str:
        """报告展示名：优先 name；旧数据回退 ``{plan.name} {generated_at}``。

        Args:
            obj: TestReport 实例。

        Returns:
            str: 报告展示名。
        """
        if obj.name:
            return obj.name
        if obj.generated_at:
            return f"{obj.plan.name} {obj.generated_at:%Y-%m-%d %H:%M}"
        return f"{obj.plan.name} 报告"


class TestReportSummarySerializer(serializers.Serializer):
    """报告聚合摘要（非 ORM 模型，由 ReportGenerator 计算）。

    v2 口径：total=已分配用例数；executed=已执行用例数；
    progress 与 pass_rate 解耦（分母分别为 total 与 executed）。
    """

    plan_id = serializers.UUIDField()
    pass_rate = serializers.FloatField()
    total = serializers.IntegerField()
    executed = serializers.IntegerField(required=False, default=0)
    not_executed = serializers.IntegerField(required=False, default=0)
    passed = serializers.IntegerField()
    failed = serializers.IntegerField()
    blocked = serializers.IntegerField()
    skipped = serializers.IntegerField()
    na = serializers.IntegerField()
    progress = serializers.FloatField(required=False, default=0.0)
    failed_cases = serializers.ListField(required=False)
    trend = serializers.ListField(required=False)
    distributions = serializers.DictField(required=False, default=dict)
    pdf_url = serializers.CharField(required=False, allow_blank=True)
