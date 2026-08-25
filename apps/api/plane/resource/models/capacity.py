"""产能 / 可用度模型。"""
from django.db import models

from plane.resource.models.base import BaseTenantModel


class CapacityPlan(BaseTenantModel):
    """成员在某个时间窗内的可用人天 / 占用 / 休假。"""

    project = models.ForeignKey(
        "db.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="capacity_plans",
    )
    member = models.ForeignKey(
        "db.User",
        on_delete=models.CASCADE,
        related_name="capacity_plans",
        verbose_name="成员",
    )
    start_date = models.DateField(verbose_name="开始日期")
    end_date = models.DateField(verbose_name="结束日期")
    available_days = models.FloatField(default=0.0, verbose_name="可用人天")
    occupied_days = models.FloatField(default=0.0, verbose_name="占用人天")
    leave_days = models.FloatField(default=0.0, verbose_name="休假人天")

    class Meta:
        ordering = ["start_date"]
        verbose_name = "产能计划"
        verbose_name_plural = "产能计划"

    def __str__(self) -> str:
        """返回产能摘要。"""
        return f"{self.member_id} {self.start_date}~{self.end_date}"
