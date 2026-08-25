"""技能枚举 / 成员技能 序列化器。"""
from rest_framework import serializers

from plane.db.models import User
from plane.resource.models import SkillTag, MemberSkill
from plane.utils.validators import OptionalProjectUniqueTogetherValidator


class SkillTagSerializer(serializers.ModelSerializer):
    """技能枚举序列化器。"""

    class Meta:
        """元信息。"""

        model = SkillTag
        fields = "__all__"
        read_only_fields = ("id", "tenant_id", "created_at", "updated_at")


class MemberSkillSerializer(serializers.ModelSerializer):
    """成员技能序列化器（展示时展开技能名称）。

    修复说明（QA P0-4 / P1-7）：member_id 由 UUIDField 改为 PrimaryKeyRelatedField，
    将 body 中的 UUID 字符串解析为 User 实例后再赋给 FK，避免 member UUID 赋 FK 崩溃；
    project 端点级 required=False（前端 createMemberSkill 不传 project），
    由 URL project_id 注入。
    """

    member_id = serializers.PrimaryKeyRelatedField(
        source="member",
        queryset=User.objects.all(),
        required=True,
    )
    skill_name = serializers.CharField(source="skill_tag.name", read_only=True)
    skill_category = serializers.CharField(
        source="skill_tag.category", read_only=True
    )
    member_email = serializers.CharField(
        source="member.email", read_only=True, default=""
    )

    class Meta:
        """元信息。"""

        model = MemberSkill
        fields = (
            "id",
            "project",
            "member_id",
            "member_email",
            "skill_tag",
            "skill_name",
            "skill_category",
            "proficiency",
            "role",
            "tenant_id",
            "created_at",
        )
        read_only_fields = (
            "id",
            "tenant_id",
            "created_at",
            "updated_at",
            "member_email",
            "skill_name",
            "skill_category",
        )
        extra_kwargs = {
            "project": {"required": False, "allow_null": True},
        }
        # project 由 URL 注入，默认 UniqueTogetherValidator 会强制其 required，
        # 故替换为 OptionalProjectUniqueTogetherValidator。
        validators = [
            OptionalProjectUniqueTogetherValidator(
                queryset=MemberSkill.objects.all(),
                fields=("project", "member_id", "skill_tag"),
            ),
        ]
