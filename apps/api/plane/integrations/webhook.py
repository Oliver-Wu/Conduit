"""接收 Jenkins 连接器状态推送（可选，REQ-INT-06 实时性增强）。

连接器默认轮询 30s；若 Jenkins 开放 webhook，可由连接器把状态变更推回本端点，
用于实时刷新前端 Pipeline 卡片。本视图校验内部 service token 后写入缓存/广播。
"""
import logging

from django.conf import settings
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)


class JenkinsWebhookReceiverView(APIView):
    """接收连接器推送的流水线状态变更。"""

    permission_classes = [AllowAny]

    def post(self, request, slug=None, project_id=None):
        """处理状态推送。

        Expected body: {instance, job, build, status, stages: [...]}
        """
        token = request.headers.get("Authorization", "").replace("Bearer ", "")
        expected = getattr(settings, "JENKINS_SERVICE_TOKEN", "")
        if not expected or token != expected:
            return Response(
                {"error": "无效的服务令牌", "error_code": "UNAUTHORIZED"},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        payload = request.data
        # 此处可写入 Redis 缓存并触发前端订阅刷新；v1 仅记录。
        logger.info("收到 Jenkins 状态推送: %s", payload.get("job"))
        return Response({"received": True}, status=status.HTTP_200_OK)
