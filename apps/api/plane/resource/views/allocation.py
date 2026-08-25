"""分配矩阵写入视图。

注：ARCH 第 3.3 节 REST API 表未单列分配比例的「写入」端点，但 PRD REQ-RES-03
要求矩阵可维护分配比例。为让分配矩阵可填充（否则矩阵恒空），补充本视图集，
注册在 `resources/allocations/`（GET 列表 / POST 创建 / PATCH 更新）。
"""
from rest_framework import serializers

from plane.db.models import Project, User
from plane.resource.models import AllocationMatrix
from plane.resource.serializers import AllocationMatrixSerializer
from plane.testmanagement.views.base import ProjectScopedViewSet
from plane.utils.validators import OptionalProjectUniqueTogetherValidator


class AllocationWriteSerializer(AllocationMatrixSerializer):
    """分配矩阵写入序列化器（输入使用 member_id / project_id）。

    修复说明（QA P0-3）：
    - member_id 由 UUIDField 改为 PrimaryKeyRelatedField，避免 member UUID 赋 FK 崩溃；
    - 后端接受前端实际传法 `project_id` 并映射到 project FK（write_only），
      不再要求 body 提供 `project` 字段；project 值最终由 URL project_id 注入。
    """

    member_id = serializers.PrimaryKeyRelatedField(
        source="member",
        queryset=User.objects.all(),
        required=True,
    )
    project_id = serializers.PrimaryKeyRelatedField(
        source="project",
        queryset=Project.objects.all(),
        required=False,
        allow_null=True,
        write_only=True,
    )

    class Meta(AllocationMatrixSerializer.Meta):
        """元信息。

        project 仅作输出（read_only）：输入统一走 project_id（write_only），
        避免与 project 同时映射同一模型字段触发 UniqueTogetherValidator 断言；
        project 最终值由 URL project_id 注入。
        """

        fields = (
            "id",
            "project",
            "project_id",
            "member_id",
            "allocation_pct",
            "note",
            "tenant_id",
            "created_at",
        )
        read_only_fields = (
            "id",
            "project",
            "tenant_id",
            "created_at",
            "updated_at",
        )
        # project 由 URL 注入，默认 UniqueTogetherValidator 会强制其 required，
        # 故替换为 OptionalProjectUniqueTogetherValidator（字段名为 project_id/member_id）。
        validators = [
            OptionalProjectUniqueTogetherValidator(
                queryset=AllocationMatrix.objects.all(),
                fields=("project_id", "member_id"),
            ),
        ]


class AllocationMatrixViewSet(ProjectScopedViewSet):
    """分配矩阵（分配比例）读写视图集。"""

    model = AllocationMatrix
    serializer_class = AllocationWriteSerializer
