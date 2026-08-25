"""技能枚举 / 成员技能 视图。"""
from django.conf import settings

from plane.resource.models import SkillTag, MemberSkill
from plane.resource.serializers import SkillTagSerializer, MemberSkillSerializer
from plane.testmanagement.views.base import ProjectScopedViewSet


class SkillTagViewSet(ProjectScopedViewSet):
    """技能受控枚举管理。

    技能枚举为全局受控目录（SkillTag 枚举表，不按项目隔离），
    仅注入 tenant_id / 审计字段；查询返回全部启用枚举。
    """

    model = SkillTag
    serializer_class = SkillTagSerializer

    def get_queryset(self):
        """返回全部技能枚举（受控目录，不按项目过滤）。"""
        return SkillTag.objects.all()

    def perform_create(self, serializer):
        """创建枚举时注入 tenant_id / created_by（无 project 字段）。"""
        serializer.save(
            tenant_id=settings.DEFAULT_TENANT_ID,
            created_by=self.request.user,
        )


class MemberSkillViewSet(ProjectScopedViewSet):
    """成员技能档案视图集。"""

    model = MemberSkill
    serializer_class = MemberSkillSerializer
