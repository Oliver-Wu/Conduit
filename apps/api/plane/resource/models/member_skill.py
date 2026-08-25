"""成员技能档案（受控枚举）模型。"""
from django.db import models

from plane.resource.models.base import BaseTenantModel


class SkillTag(BaseTenantModel):
    """技能受控枚举表（v1 已拍板：技能标签为受控枚举）。"""

    name = models.CharField(max_length=128, verbose_name="技能名称")
    category = models.CharField(
        max_length=64, blank=True, default="", verbose_name="技能分类"
    )
    is_active = models.BooleanField(default=True, verbose_name="启用")

    class Meta:
        ordering = ["category", "name"]
        verbose_name = "技能枚举"
        verbose_name_plural = "技能枚举"
        unique_together = ("name", "category")

    def __str__(self) -> str:
        """返回技能名称。"""
        return self.name


class MemberSkill(BaseTenantModel):
    """成员技能档案：技能（关联受控枚举）+ 熟练度 + 角色。"""

    project = models.ForeignKey(
        "db.Project",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="member_skills",
    )
    member = models.ForeignKey(
        "db.User",
        on_delete=models.CASCADE,
        related_name="skills",
        verbose_name="成员",
    )
    skill_tag = models.ForeignKey(
        SkillTag,
        on_delete=models.PROTECT,
        related_name="member_skills",
        verbose_name="技能",
    )
    proficiency = models.PositiveSmallIntegerField(
        default=1, verbose_name="熟练度", help_text="1-5"
    )
    role = models.CharField(
        max_length=64, blank=True, default="", verbose_name="角色"
    )

    class Meta:
        ordering = ["-proficiency"]
        verbose_name = "成员技能"
        verbose_name_plural = "成员技能"
        unique_together = ("project", "member", "skill_tag")

    def __str__(self) -> str:
        """返回技能档案摘要。"""
        return f"{self.member_id} - {self.skill_tag_id} ({self.proficiency})"

    def save(self, *args, **kwargs) -> None:
        """熟练度约束在 1-5。"""
        self.proficiency = max(1, min(5, int(self.proficiency or 1)))
        super().save(*args, **kwargs)
