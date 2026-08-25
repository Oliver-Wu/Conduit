"""分配矩阵 聚合视图。"""
from rest_framework import status
from rest_framework.response import Response

from plane.api.views.base import BaseAPIView
from plane.app.permissions import ProjectEntityPermission
from plane.resource.services.matrix_aggregator import MatrixAggregator


class MatrixView(BaseAPIView):
    """项目 × 成员分配矩阵聚合接口（GET）。"""

    permission_classes = [ProjectEntityPermission]

    def get(self, request, slug=None, project_id=None):
        """返回当前工作区下成员分配矩阵。

        Args:
            request: HTTP 请求。
            slug: 工作区 slug。
            project_id: 项目 UUID。

        Returns:
            Response: {projects, members}
        """
        if not project_id:
            return Response(
                {"error": "缺少 project_id", "error_code": "MISSING_PROJECT"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        data = MatrixAggregator(project_id).aggregate()
        return Response(data)
