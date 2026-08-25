"""测试用例 / 标签 序列化器。"""
from rest_framework import serializers

from plane.testmanagement.models import TestCase, TestCaseLabel


class TestCaseLabelSerializer(serializers.ModelSerializer):
    """用例标签序列化器。"""

    class Meta:
        """元信息。"""

        model = TestCaseLabel
        fields = ("id", "case", "label", "created_at")
        read_only_fields = ("id", "created_at")


class TestCaseSerializer(serializers.ModelSerializer):
    """测试用例序列化器。"""

    labels = TestCaseLabelSerializer(many=True, required=False, read_only=True)

    class Meta:
        """元信息。"""

        model = TestCase
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at", "tenant_id")
        extra_kwargs = {
            "project": {"required": False, "allow_null": True},
            "folder": {"required": False, "allow_null": True},
            "module": {"required": False, "allow_null": True},
        }

    def validate_steps(self, value) -> list:
        """校验步骤数组结构。"""
        if not isinstance(value, list):
            raise serializers.ValidationError("steps 必须为数组")
        for idx, step in enumerate(value):
            if not isinstance(step, dict):
                raise serializers.ValidationError(f"步骤#{idx} 必须为对象")
            step.setdefault("order", idx + 1)
        return value


class TestCaseCreateSerializer(TestCaseSerializer):
    """用例创建时支持批量写入标签。"""

    labels = serializers.ListField(
        child=serializers.CharField(max_length=128),
        required=False,
        write_only=True,
    )

    class Meta(TestCaseSerializer.Meta):
        """元信息。"""

        fields = [
            "id",
            "project",
            "title",
            "preconditions",
            "steps",
            "expected_result",
            "priority",
            "case_type",
            "folder",
            "module",
            "version",
            "archived",
            "labels",
        ]

    def create(self, validated_data):
        """创建用例并写标签。"""
        labels = validated_data.pop("labels", [])
        case = super().create(validated_data)
        for label in labels:
            TestCaseLabel.objects.get_or_create(case=case, label=label)
        return case
