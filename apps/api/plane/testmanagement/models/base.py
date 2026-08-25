"""自研模块的租户抽象基类。

遵循 Plane 现有 BaseModel 约定（UUID 主键 / 时间戳 / 软删除 / 审计人），
额外注入 tenant_id。v1 单租户下 tenant_id 由 settings.DEFAULT_TENANT_ID
默认写入，不参与查询隔离；后续多租户仅需在此基类与少量 middleware 改逻辑。
"""
import uuid

from django.conf import settings
from django.db import models

from plane.db.models.base import BaseModel


def _default_tenant_id() -> uuid.UUID:
    """返回默认租户 ID（v1 单租户常量）。"""
    return getattr(settings, "DEFAULT_TENANT_ID", None)


class BaseTenantModel(BaseModel):
    """所有自研实体统一继承的租户基类。"""

    tenant_id = models.UUIDField(
        default=_default_tenant_id,
        editable=False,
        db_index=True,
        help_text="租户标识；v1 单租户下由默认常量写入，不做隔离逻辑。",
    )

    class Meta:
        abstract = True
