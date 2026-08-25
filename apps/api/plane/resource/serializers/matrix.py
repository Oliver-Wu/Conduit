"""分配矩阵 序列化器。"""
from rest_framework import serializers

from plane.resource.models import AllocationMatrix


class AllocationMatrixSerializer(serializers.ModelSerializer):
    """分配矩阵序列化器。

    修复说明（QA P0-3 / P1-7）：project 端点级 required=False，
    由 URL project_id 注入；写入字段名统一见 AllocationWriteSerializer
    （前端传 project_id / member_id）。
    """

    class Meta:
        """元信息。"""

        model = AllocationMatrix
        fields = "__all__"
        read_only_fields = ("id", "tenant_id", "created_at", "updated_at")
        extra_kwargs = {
            "project": {"required": False, "allow_null": True},
        }
