"""产能计划 序列化器。"""
from rest_framework import serializers

from plane.db.models import User
from plane.resource.models import CapacityPlan


class CapacityPlanSerializer(serializers.ModelSerializer):
    """产能计划序列化器（输入使用 member_id，与 ARCH 约定一致）。

    修复说明（QA P0-2 / P1-7）：member_id 由 UUIDField 改为 PrimaryKeyRelatedField，
    将 body 中的 UUID 字符串解析为 User 实例后再赋给 FK，避免 member UUID 赋 FK 崩溃；
    project 端点级 required=False，由 URL project_id 注入。
    """

    member_id = serializers.PrimaryKeyRelatedField(
        source="member",
        queryset=User.objects.all(),
        required=True,
    )
    member_email = serializers.CharField(
        source="member.email", read_only=True, default=""
    )

    class Meta:
        """元信息。"""

        model = CapacityPlan
        fields = (
            "id",
            "project",
            "member_id",
            "member_email",
            "start_date",
            "end_date",
            "available_days",
            "occupied_days",
            "leave_days",
            "tenant_id",
            "created_at",
        )
        read_only_fields = (
            "id",
            "tenant_id",
            "created_at",
            "updated_at",
            "member_email",
        )
        extra_kwargs = {
            "project": {"required": False, "allow_null": True},
        }
