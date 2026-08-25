"""测试用例 视图。"""
from rest_framework.decorators import action
from rest_framework.response import Response

from plane.testmanagement.models import TestCase
from plane.testmanagement.serializers import TestCaseSerializer, TestCaseCreateSerializer
from plane.testmanagement.views.base import ProjectScopedViewSet


class TestCaseViewSet(ProjectScopedViewSet):
    """测试用例视图集：CRUD + 按目录/模块/类型/优先级过滤。"""

    model = TestCase

    def get_serializer_class(self):
        """创建时启用标签写入序列化器。"""
        if self.action == "create":
            return TestCaseCreateSerializer
        return TestCaseSerializer

    def get_queryset(self):
        """按项目过滤，并支持 query 过滤（q/label/folder/module/case_type/priority/archived）。"""
        qs = super().get_queryset()
        q = self.request.query_params.get("q")
        label = self.request.query_params.get("label")
        folder = self.request.query_params.get("folder")
        module = self.request.query_params.get("module")
        case_type = self.request.query_params.get("case_type")
        priority = self.request.query_params.get("priority")
        archived = self.request.query_params.get("archived")
        if q:
            qs = qs.filter(title__icontains=q)
        if label:
            qs = qs.filter(labels__label__icontains=label)
        if folder:
            qs = qs.filter(folder_id=folder)
        if module:
            qs = qs.filter(module_id=module)
        if case_type:
            qs = qs.filter(case_type=case_type)
        if priority:
            qs = qs.filter(priority=priority)
        if archived in ("true", "false"):
            qs = qs.filter(archived=(archived == "true"))
        return qs.distinct()

    @action(detail=True, methods=["post"], url_path="archive")
    def archive(self, request, slug=None, project_id=None, pk=None):
        """归档/取消归档用例。"""
        case = self.get_object()
        case.archived = not case.archived
        case.save(update_fields=["archived", "updated_at"])
        return Response({"id": str(case.id), "archived": case.archived})
