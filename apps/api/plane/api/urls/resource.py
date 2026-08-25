# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""资源管理路由（挂载于 /api/v1/workspaces/{slug}/projects/{project_id}/）。

资源端点带 `resources/` 前缀，不带应用名前缀。
"""
from django.urls import path

from plane.resource.views import (
    MemberSkillViewSet,
    SkillTagViewSet,
    CapacityPlanViewSet,
    MatrixView,
    AllocationMatrixViewSet,
)

urlpatterns = [
    # 成员技能档案
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/members/",
        MemberSkillViewSet.as_view({"get": "list", "post": "create"}),
        name="resource-members",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/members/<uuid:pk>/",
        MemberSkillViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="resource-members",
    ),
    # 技能受控枚举
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/skill-tags/",
        SkillTagViewSet.as_view({"get": "list", "post": "create"}),
        name="resource-skill-tags",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/skill-tags/<uuid:pk>/",
        SkillTagViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="resource-skill-tags",
    ),
    # 产能规划
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/capacity/",
        CapacityPlanViewSet.as_view({"get": "list", "post": "create"}),
        name="resource-capacity",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/capacity/<uuid:pk>/",
        CapacityPlanViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="resource-capacity",
    ),
    # 分配矩阵（聚合视图）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/matrix/",
        MatrixView.as_view(),
        name="resource-matrix",
    ),
    # 分配矩阵（写入视图）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/allocations/",
        AllocationMatrixViewSet.as_view({"get": "list", "post": "create"}),
        name="resource-allocations",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/resources/allocations/<uuid:pk>/",
        AllocationMatrixViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="resource-allocations",
    ),
]
