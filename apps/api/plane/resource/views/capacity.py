"""产能计划 视图。"""
from plane.resource.models import CapacityPlan
from plane.resource.serializers import CapacityPlanSerializer
from plane.testmanagement.views.base import ProjectScopedViewSet


class CapacityPlanViewSet(ProjectScopedViewSet):
    """产能/可用度视图集。"""

    model = CapacityPlan
    serializer_class = CapacityPlanSerializer
