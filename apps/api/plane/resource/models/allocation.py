"""分配矩阵模型。"""
from django.db import models

from plane.resource.models.base import BaseTenantModel


class AllocationMatrix(BaseTenantModel):
    """项目 × 成员的分配比例（负荷%）；用于矩阵视图与过载/闲置识别。"""

    project = models.ForeignKey(
        "db.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="allocations",
    )
    member = models.ForeignKey(
        "db.User",
        on_delete=models.CASCADE,
        related_name="allocations",
        verbose_name="成员",
    )
    allocation_pct = models.FloatField(
        default=0.0, verbose_name="分配比例", help_text="0-100"
    )
    note = models.CharField(
        max_length=255, blank=True, default="", verbose_name="备注"
    )

    class Meta:
        ordering = ["member", "project"]
        verbose_name = "分配矩阵"
        verbose_name_plural = "分配矩阵"
        unique_together = ("project", "member")

    def __str__(self) -> str:
        """返回分配摘要。"""
        return f"{self.member_id}@{self.project_id}={self.allocation_pct}%"

    def save(self, *args, **kwargs) -> None:
        """分配比例约束在 0-100。"""
        self.allocation_pct = max(0.0, min(100.0, float(self.allocation_pct or 0)))
        super().save(*args, **kwargs)
