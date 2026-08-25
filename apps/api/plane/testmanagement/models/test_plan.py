"""测试计划与用例分组目录模型。"""
from django.db import models

from plane.testmanagement.models.base import BaseTenantModel


class TestPlan(BaseTenantModel):
    """测试计划：关联项目、迭代(Cycle)、模块(Module)，设定时间窗与负责人。"""

    project = models.ForeignKey(
        "db.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="test_plans",
    )
    name = models.CharField(max_length=255, verbose_name="计划名称")
    description = models.TextField(blank=True, default="", verbose_name="描述")
    start_date = models.DateField(null=True, blank=True, verbose_name="开始日期")
    end_date = models.DateField(null=True, blank=True, verbose_name="结束日期")
    owner = models.ForeignKey(
        "db.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="owned_test_plans",
        verbose_name="负责人",
    )
    cycle = models.ForeignKey(
        "db.Cycle",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="test_plans",
        verbose_name="关联迭代",
    )
    module = models.ForeignKey(
        "db.Module",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="test_plans",
        verbose_name="关联模块",
    )
    progress = models.PositiveSmallIntegerField(
        default=0,
        verbose_name="进度",
        help_text="非规范化的执行进度百分比（0-100）。",
    )

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "测试计划"
        verbose_name_plural = "测试计划"

    def __str__(self) -> str:
        """返回计划名称。"""
        return self.name or str(self.pk)

    def save(self, *args, **kwargs) -> None:
        """保存钩子：v1 进度由 API/前端维护，此处保留扩展点。

        Args:
            *args: 透传给父类 save。
            **kwargs: 透传给父类 save。
        """
        self.progress = max(0, min(100, int(self.progress or 0)))
        super().save(*args, **kwargs)


class PlanCase(BaseTenantModel):
    """计划-用例显式关联：用例分配的落点、进度与报告分母的基准。

    一个 (plan, case) 组合最多一条有效分配（unique_together 幂等）；
    删除走软删除（BaseModel manager），不级联删除 TestExecution 执行历史。
    """

    plan = models.ForeignKey(
        TestPlan,
        on_delete=models.CASCADE,
        related_name="assigned_cases",
        verbose_name="所属计划",
    )
    case = models.ForeignKey(
        "testmanagement.TestCase",
        on_delete=models.CASCADE,
        related_name="plan_assignments",
        verbose_name="用例",
    )
    added_by = models.ForeignKey(
        "db.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name="分配人",
    )
    assigned_to = models.ForeignKey(
        "db.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name="执行人",
        help_text="P1：计划成员分工；P0 可为空",
    )
    sort_order = models.PositiveIntegerField(default=0, verbose_name="排序")

    class Meta:
        """元信息。"""

        unique_together = ("plan", "case")
        ordering = ["sort_order", "created_at"]
        verbose_name = "计划用例分配"
        verbose_name_plural = "计划用例分配"

    def __str__(self) -> str:
        """返回分配摘要。"""
        return f"plan={self.plan_id} case={self.case_id}"


class TestSuiteFolder(BaseTenantModel):
    """用例分组目录（支持层级嵌套）。"""

    project = models.ForeignKey(
        "db.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="test_suite_folders",
    )
    parent = models.ForeignKey(
        "self",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="children",
        verbose_name="父目录",
    )
    name = models.CharField(max_length=255, verbose_name="目录名称")

    class Meta:
        ordering = ["name"]
        verbose_name = "用例目录"
        verbose_name_plural = "用例目录"

    def __str__(self) -> str:
        """返回目录名称。"""
        return self.name or str(self.pk)
