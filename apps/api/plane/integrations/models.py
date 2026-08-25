"""集成应用模型。

复用 Plane 原生 GitHub/GitLab 集成；本文件仅新增 Jenkins 实例配置模型。
凭据不落明文：仅保存 credential_ref（令牌引用），真实 Token 由 Jenkins 连接器
从环境变量 / 密钥管理服务按引用读取。
"""
import uuid

from django.conf import settings
from django.db import models

from plane.db.models.base import BaseModel


def _default_tenant_id() -> uuid.UUID:
    """返回默认租户 ID（v1 单租户常量）。"""
    return getattr(settings, "DEFAULT_TENANT_ID", None)


class JenkinsInstance(BaseModel):
    """Jenkins 实例配置（SaaS/私有均可，v1 默认 SaaS）。"""

    project = models.ForeignKey(
        "db.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="jenkins_instances",
    )
    tenant_id = models.UUIDField(
        default=_default_tenant_id,
        db_index=True,
        help_text="租户标识；v1 单租户下由默认常量写入，不做隔离逻辑。",
    )
    name = models.CharField(max_length=255, verbose_name="实例名称")
    base_url = models.URLField(max_length=512, verbose_name="Jenkins 地址")
    credential_ref = models.CharField(
        max_length=255,
        verbose_name="凭据引用",
        help_text="Token 引用（如 env:JENKINS_PROD_TOKEN），不保存明文。",
    )
    last_sync = models.DateTimeField(null=True, blank=True, verbose_name="最后同步")

    class Meta:
        ordering = ["name"]
        verbose_name = "Jenkins 实例"
        verbose_name_plural = "Jenkins 实例"
        unique_together = ("project", "name")

    def __str__(self) -> str:
        """返回实例名称。"""
        return self.name
