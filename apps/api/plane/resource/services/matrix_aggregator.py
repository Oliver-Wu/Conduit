"""分配矩阵负荷聚合。

读取 AllocationMatrix（分配%）、CapacityPlan（可用人天）、MemberSkill（角色/技能），
按成员聚合总负荷并判定状态（正常 / 过载 / 闲置）。
"""
from collections import defaultdict

from plane.db.models import Project
from plane.resource.models import AllocationMatrix, CapacityPlan, MemberSkill

# 负荷阈值（百分比）。
OVERLOAD_THRESHOLD = 100.0
IDLE_THRESHOLD = 30.0


class MatrixAggregator:
    """资源分配矩阵聚合器。"""

    def __init__(self, project_id) -> None:
        """初始化。

        Args:
            project_id: 当前项目 UUID（用于定位工作区与成员范围）。
        """
        self.project_id = project_id

    @staticmethod
    def classify_load(total_pct: float) -> str:
        """根据总负荷百分比判定状态。

        Args:
            total_pct: 成员总分配负荷百分比。

        Returns:
            str: "overload" | "idle" | "normal"
        """
        if total_pct >= OVERLOAD_THRESHOLD:
            return "overload"
        if total_pct <= IDLE_THRESHOLD:
            return "idle"
        return "normal"

    def aggregate(self) -> dict:
        """聚合当前工作区下的分配矩阵。

        Returns:
            dict: {projects, members}
        """
        project = Project.objects.get(pk=self.project_id)
        workspace = project.workspace
        projects = list(Project.objects.filter(workspace=workspace))
        project_index = {str(p.id): p.name for p in projects}

        # 默认 manager 已过滤软删除（deleted_at__isnull=True）
        allocations = AllocationMatrix.objects.filter(
            project__in=projects
        ).select_related("member", "project")
        capacity_qs = CapacityPlan.objects.filter(project__in=projects).select_related("member")
        skills_qs = MemberSkill.objects.filter(project__in=projects).select_related(
            "member", "skill_tag"
        )

        # 成员 -> {project_id: pct}
        member_alloc = defaultdict(dict)
        for alloc in allocations:
            member_alloc[str(alloc.member_id)][str(alloc.project_id)] = (
                alloc.allocation_pct
            )

        # 成员 -> 产能（可用人天合计）
        member_capacity = defaultdict(float)
        for cap in capacity_qs:
            member_capacity[str(cap.member_id)] += cap.available_days

        # 成员 -> 技能
        member_skills = defaultdict(list)
        for sk in skills_qs:
            member_skills[str(sk.member_id)].append(
                {
                    "skill": sk.skill_tag.name,
                    "proficiency": sk.proficiency,
                    "role": sk.role,
                }
            )

        members = []
        for member_id, alloc_map in member_alloc.items():
            total_load = sum(alloc_map.values())
            member_obj = allocations.filter(member_id=member_id).first()
            member = getattr(member_obj, "member", None)
            members.append(
                {
                    "member_id": member_id,
                    "email": getattr(member, "email", "") if member else "",
                    "allocations": alloc_map,
                    "total_load": round(total_load, 2),
                    "status": self.classify_load(total_load),
                    "available_days": round(member_capacity.get(member_id, 0.0), 2),
                    "skills": member_skills.get(member_id, []),
                }
            )

        return {
            "projects": [
                {"id": pid, "name": name} for pid, name in project_index.items()
            ],
            "members": members,
        }
