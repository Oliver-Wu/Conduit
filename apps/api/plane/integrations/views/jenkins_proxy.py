"""Jenkins 代理视图：将前端请求转发到独立 jenkins-connector 服务。

安全约定（见 ARCH 第 7 节）：
- 前端不直连 Jenkins，也不持有凭据；
- 主应用 proxy 用内部 JENKINS_SERVICE_TOKEN 转发到连接器；
- 连接器按 instance.credential_ref 从自身环境变量读取真实 Token。
"""
import logging

import requests
from django.conf import settings
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from plane.integrations.models import JenkinsInstance
from plane.testmanagement.views.base import ProjectScopedViewSet
from plane.utils.validators import OptionalProjectUniqueTogetherValidator

logger = logging.getLogger(__name__)


def _connector_base() -> str:
    """返回 Jenkins 连接器基地址。"""
    return getattr(
        settings, "JENKINS_CONNECTOR_URL", "http://jenkins-connector:8080"
    ).rstrip("/")


def _service_headers() -> dict:
    """构造内部 service token 鉴权头。"""
    token = getattr(settings, "JENKINS_SERVICE_TOKEN", "")
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


class JenkinsInstanceViewSet(ProjectScopedViewSet):
    """Jenkins 实例配置管理（项目作用域）。"""

    model = JenkinsInstance

    def get_serializer_class(self):
        """复用简单序列化器。"""
        from rest_framework import serializers

        class _Ser(serializers.ModelSerializer):
            class Meta:
                model = JenkinsInstance
                fields = (
                    "id",
                    "project",
                    "name",
                    "base_url",
                    "credential_ref",
                    "last_sync",
                    "created_at",
                    "updated_at",
                )
                read_only_fields = ("id", "last_sync", "created_at", "updated_at")
                # 修复说明（QA P1-5 / P1-7）：前端 createJenkinsInstance 不传 project，
                # project 端点级 required=False，由 URL project_id 注入。
                extra_kwargs = {
                    "project": {"required": False, "allow_null": True},
                }
                # project 由 URL 注入，默认 UniqueTogetherValidator 会强制其 required，
                # 故替换为 OptionalProjectUniqueTogetherValidator。
                validators = [
                    OptionalProjectUniqueTogetherValidator(
                        queryset=JenkinsInstance.objects.all(),
                        fields=("project", "name"),
                    ),
                ]

        return _Ser


class JenkinsJobsProxyView(APIView):
    """经连接器拉取 Job / Pipeline 列表与状态（组件化展示数据源）。"""

    permission_classes = [IsAuthenticated]

    def get(self, request, slug=None, project_id=None):
        """转发到连接器 /jobs。"""
        instance_id = request.query_params.get("instance")
        qs = JenkinsInstance.objects.filter(project_id=project_id)
        if instance_id:
            qs = qs.filter(id=instance_id)
        instance = qs.first()
        if not instance:
            return Response(
                {"error": "未配置 Jenkins 实例", "error_code": "NO_INSTANCE"},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            resp = requests.get(
                f"{_connector_base()}/jobs",
                params={"instance": instance.name},
                headers=_service_headers(),
                json={
                    "base_url": instance.base_url,
                    "credential_ref": instance.credential_ref,
                },
                timeout=15,
            )
            resp.raise_for_status()
        except requests.RequestException as exc:  # pragma: no cover
            logger.exception("Jenkins 连接器调用失败")
            return Response(
                {"error": f"连接器调用失败: {exc}", "error_code": "CONNECTOR_ERROR"},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(resp.json())


class JenkinsJobBuildView(APIView):
    """触发 Jenkins 构建（P1 功能，预留接口）。"""

    permission_classes = [IsAuthenticated]

    def post(self, request, slug=None, project_id=None, name=None):
        """转发到连接器 /jobs/{name}/build。"""
        instance_id = request.query_params.get("instance")
        instance = JenkinsInstance.objects.filter(
            project_id=project_id, id=instance_id
        ).first()
        if not instance:
            return Response(
                {"error": "未配置 Jenkins 实例", "error_code": "NO_INSTANCE"},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            resp = requests.post(
                f"{_connector_base()}/jobs/{name}/build",
                headers=_service_headers(),
                json={
                    "base_url": instance.base_url,
                    "credential_ref": instance.credential_ref,
                    "params": request.data.get("params", {}),
                },
                timeout=30,
            )
            resp.raise_for_status()
        except requests.RequestException as exc:  # pragma: no cover
            return Response(
                {"error": f"构建触发失败: {exc}", "error_code": "BUILD_ERROR"},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(resp.json(), status=status.HTTP_202_ACCEPTED)


class JenkinsJobLogsView(APIView):
    """获取构建日志（组件下钻）。"""

    permission_classes = [IsAuthenticated]

    def get(self, request, slug=None, project_id=None, name=None):
        """转发到连接器 /jobs/{name}/logs?build=。"""
        build = request.query_params.get("build", "lastBuild")
        instance_id = request.query_params.get("instance")
        instance = JenkinsInstance.objects.filter(
            project_id=project_id, id=instance_id
        ).first()
        if not instance:
            return Response(
                {"error": "未配置 Jenkins 实例", "error_code": "NO_INSTANCE"},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            resp = requests.get(
                f"{_connector_base()}/jobs/{name}/logs",
                params={"build": build},
                headers=_service_headers(),
                json={
                    "base_url": instance.base_url,
                    "credential_ref": instance.credential_ref,
                },
                timeout=15,
            )
            resp.raise_for_status()
        except requests.RequestException as exc:  # pragma: no cover
            return Response(
                {"error": f"日志获取失败: {exc}", "error_code": "LOG_ERROR"},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        return Response(resp.json())
