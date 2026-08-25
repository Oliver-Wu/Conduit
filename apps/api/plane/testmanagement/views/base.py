"""自研模块统一视图基类。

约定（见 ARCH 第 7 节）：
- 所有端点挂在 workspaces/{slug}/projects/{project_id}/ 命名空间；
- 按 project_id 过滤；v1 不做租户隔离；
- 自动注入 tenant_id 与审计字段（created_by/updated_by）。
"""
from django.conf import settings

from plane.api.views.base import BaseViewSet
from plane.app.permissions import ProjectEntityPermission


class ProjectScopedViewSet(BaseViewSet):
    """按项目过滤、自动注入租户与审计信息的通用视图集。"""

    permission_classes = [ProjectEntityPermission]
    lookup_field = "pk"
    model = None
    serializer_class = None

    def get_queryset(self):
        """按 URL 中的 project_id 过滤当前应用实体。

        默认 manager 已过滤软删除（deleted_at__isnull=True）。
        """
        if self.model is None:
            raise NotImplementedError("子类必须设置 self.model")
        return self.model.objects.filter(project_id=self.kwargs.get("project_id"))

    def perform_create(self, serializer):
        """创建时注入 project_id / tenant_id / created_by。"""
        serializer.save(
            project_id=self.kwargs.get("project_id"),
            tenant_id=settings.DEFAULT_TENANT_ID,
            created_by=self.request.user,
        )

    def perform_update(self, serializer):
        """更新时写入 updated_by。"""
        serializer.save(updated_by=self.request.user)
