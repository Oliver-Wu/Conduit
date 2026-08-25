"""测试报告（聚合快照）模型。"""
from django.db import models

from plane.testmanagement.models.base import BaseTenantModel


class TestReport(BaseTenantModel):
    """测试报告：由计划聚合生成的快照，记录通过率与各项计数及 PDF 链接。

    v2.1：增加 name / remark / include_trend 字段，支持「独立命名报告 +
    报告历史列表」（对齐 ONES 报告中心）。
    """

    plan = models.ForeignKey(
        "testmanagement.TestPlan",
        on_delete=models.CASCADE,
        related_name="reports",
        verbose_name="所属计划",
    )
    generated_by = models.ForeignKey(
        "db.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name="生成人",
    )
    generated_at = models.DateTimeField(auto_now_add=True, verbose_name="生成时间")
    # v2.1：命名 + 备注 + 是否含趋势折线（命名报告为报告中心的独立资产）
    name = models.CharField(
        max_length=255, blank=True, default="", verbose_name="报告名称"
    )
    remark = models.TextField(blank=True, default="", verbose_name="备注")
    include_trend = models.BooleanField(default=True, verbose_name="包含趋势折线")
    pass_rate = models.FloatField(default=0.0, verbose_name="通过率")
    total = models.PositiveIntegerField(default=0, verbose_name="用例总数")
    passed = models.PositiveIntegerField(default=0, verbose_name="通过")
    failed = models.PositiveIntegerField(default=0, verbose_name="失败")
    blocked = models.PositiveIntegerField(default=0, verbose_name="阻塞")
    skipped = models.PositiveIntegerField(default=0, verbose_name="跳过")
    na = models.PositiveIntegerField(default=0, verbose_name="不适用")
    pdf_url = models.CharField(
        max_length=1024, blank=True, default="", verbose_name="PDF 链接"
    )
    distributions = models.JSONField(
        default=dict,
        blank=True,
        verbose_name="分布快照",
        help_text="按优先级/类型的结果分布，如 {by_priority: {...}, by_type: {...}}",
    )

    class Meta:
        ordering = ["-generated_at"]
        verbose_name = "测试报告"
        verbose_name_plural = "测试报告"

    def __str__(self) -> str:
        """返回报告标题（优先 name，回退默认名）。"""
        if self.name:
            return self.name
        generated = self.generated_at.strftime("%Y-%m-%d") if self.generated_at else ""
        return f"{self.plan_id} 报告 @ {generated}"
