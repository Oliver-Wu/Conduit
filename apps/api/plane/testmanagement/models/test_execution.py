"""测试执行记录模型。"""
from django.db import models

from plane.testmanagement.models.base import BaseTenantModel


class TestExecution(BaseTenantModel):
    """测试执行：在计划内运行某用例并记录结果，失败可关联缺陷(Issue)。"""

    RESULT_CHOICES = [
        ("pass", "通过"),
        ("fail", "失败"),
        ("blocked", "阻塞"),
        ("skip", "跳过"),
        ("na", "不适用"),
    ]

    plan = models.ForeignKey(
        "testmanagement.TestPlan",
        on_delete=models.CASCADE,
        related_name="executions",
        verbose_name="所属计划",
    )
    case = models.ForeignKey(
        "testmanagement.TestCase",
        on_delete=models.CASCADE,
        related_name="executions",
        verbose_name="用例",
    )
    executed_by = models.ForeignKey(
        "db.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name="执行人",
    )
    result = models.CharField(
        max_length=8, choices=RESULT_CHOICES, default="pass", verbose_name="结果"
    )
    comment = models.TextField(blank=True, default="", verbose_name="备注")
    linked_issue = models.ForeignKey(
        "db.Issue",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="test_executions",
        verbose_name="关联缺陷",
    )
    executed_at = models.DateTimeField(auto_now_add=True, verbose_name="执行时间")

    class Meta:
        ordering = ["-executed_at"]
        verbose_name = "测试执行"
        verbose_name_plural = "测试执行"

    def __str__(self) -> str:
        """返回执行摘要。"""
        return f"{self.case_id} -> {self.result}"
