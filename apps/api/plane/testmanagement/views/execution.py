"""测试执行 视图（含一键提单）。"""
from django.conf import settings
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response

from plane.testmanagement.models import TestExecution
from plane.testmanagement.serializers import TestExecutionSerializer
from plane.testmanagement.services.issue_bridge import IssueBridge
from plane.testmanagement.views.base import ProjectScopedViewSet


class TestExecutionViewSet(ProjectScopedViewSet):
    """测试执行视图集：按 plan 过滤 + raise-defect 子路由。"""

    model = TestExecution
    serializer_class = TestExecutionSerializer

    def get_queryset(self):
        """执行记录的查询集（通过 plan 间接关联 project），支持过滤。"""
        qs = TestExecution.objects.filter(
            plan__project_id=self.kwargs.get("project_id")
        )
        plan = self.request.query_params.get("plan")
        case_id = self.request.query_params.get("case_id")
        executed_by = self.request.query_params.get("executed_by")
        result = self.request.query_params.get("result")
        if plan:
            qs = qs.filter(plan_id=plan)
        if case_id:
            qs = qs.filter(case_id=case_id)
        if executed_by:
            qs = qs.filter(executed_by_id=executed_by)
        if result:
            qs = qs.filter(result=result)
        return qs

    @action(detail=True, methods=["post"], url_path="raise-defect")
    def raise_defect(self, request, slug=None, project_id=None, pk=None):
        """失败用例一键提单到 Plane Issue（复用既有 Issue 链路）。

        Returns:
            Response: {issue_id, linked_issue_id, issue_url}
        """
        execution = self.get_object()
        bridge = IssueBridge(execution, request.user, request=request)
        issue_id = bridge.create_bug()
        execution.linked_issue_id = issue_id
        execution.save(update_fields=["linked_issue", "updated_at"])
        return Response(
            {
                "issue_id": str(issue_id),
                "linked_issue_id": str(issue_id),
                "detail": "已成功关联缺陷事项",
            },
            status=status.HTTP_201_CREATED,
        )
