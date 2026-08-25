"""测试用例与标签模型。"""
from django.db import models

from plane.testmanagement.models.base import BaseTenantModel


class TestCase(BaseTenantModel):
    """用例：可复用、带步骤/预期/优先级/类型/标签/版本。"""

    PRIORITY_CHOICES = [
        ("P0", "P0"),
        ("P1", "P1"),
        ("P2", "P2"),
        ("P3", "P3"),
    ]
    CASE_TYPE_CHOICES = [
        ("功能", "功能"),
        ("接口", "接口"),
        ("性能", "性能"),
        ("UI", "UI"),
    ]

    project = models.ForeignKey(
        "db.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="test_cases",
    )
    title = models.CharField(max_length=512, verbose_name="用例标题")
    preconditions = models.TextField(
        blank=True, default="", verbose_name="前置条件"
    )
    steps = models.JSONField(
        default=list,
        blank=True,
        verbose_name="步骤",
        help_text="有序步骤数组：[{order, action, expected}]",
    )
    expected_result = models.TextField(
        blank=True, default="", verbose_name="预期结果"
    )
    priority = models.CharField(
        max_length=2, choices=PRIORITY_CHOICES, default="P1", verbose_name="优先级"
    )
    case_type = models.CharField(
        max_length=8, choices=CASE_TYPE_CHOICES, default="功能", verbose_name="类型"
    )
    folder = models.ForeignKey(
        "testmanagement.TestSuiteFolder",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="test_cases",
        verbose_name="所属目录",
    )
    module = models.ForeignKey(
        "db.Module",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="test_cases",
        verbose_name="所属模块",
    )
    version = models.CharField(
        max_length=32, default="1.0", verbose_name="版本"
    )
    archived = models.BooleanField(default=False, verbose_name="已归档")

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "测试用例"
        verbose_name_plural = "测试用例"

    def __str__(self) -> str:
        """返回用例标题。"""
        return self.title or str(self.pk)


class TestCaseLabel(BaseTenantModel):
    """用例标签（自由文本，支持检索/过滤）。"""

    case = models.ForeignKey(
        TestCase,
        on_delete=models.CASCADE,
        related_name="labels",
        verbose_name="用例",
    )
    label = models.CharField(max_length=128, verbose_name="标签")

    class Meta:
        ordering = ["label"]
        verbose_name = "用例标签"
        verbose_name_plural = "用例标签"
        unique_together = ("case", "label")

    def __str__(self) -> str:
        """返回标签文本。"""
        return self.label
