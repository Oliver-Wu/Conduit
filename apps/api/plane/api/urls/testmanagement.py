# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""测试管理路由（挂载于 /api/v1/workspaces/{slug}/projects/{project_id}/）。

按真实 Plane 风格使用显式 path 挂载，测试端点不带应用名前缀。
"""
from django.urls import path

from plane.testmanagement.views import (
    TestPlanViewSet,
    TestSuiteFolderViewSet,
    TestCaseViewSet,
    TestExecutionViewSet,
    TestReportViewSet,
)

urlpatterns = [
    # 测试计划
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/",
        TestPlanViewSet.as_view({"get": "list", "post": "create"}),
        name="test-plans",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/<uuid:pk>/",
        TestPlanViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="test-plans",
    ),
    # 计划下执行（列表 / 记录结果）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/<uuid:pk>/executions/",
        TestPlanViewSet.as_view({"get": "executions", "post": "executions"}),
        name="test-plan-executions",
    ),
    # 计划-用例分配（列表 / 批量分配）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/<uuid:pk>/cases/",
        TestPlanViewSet.as_view({"get": "cases", "post": "cases"}),
        name="test-plan-cases",
    ),
    # 计划-用例分配（更新 / 移除）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/<uuid:pk>/cases/<uuid:case_pk>/",
        TestPlanViewSet.as_view({"patch": "case_detail", "delete": "case_detail"}),
        name="test-plan-case-detail",
    ),
    # 计划报告（聚合 JSON / PDF）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/<uuid:pk>/report/",
        TestPlanViewSet.as_view({"get": "report"}),
        name="test-plan-report",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/<uuid:pk>/report/pdf/",
        TestPlanViewSet.as_view({"get": "report_pdf"}),
        name="test-plan-report-pdf",
    ),
    # 计划覆盖度（按 module 聚合，P1）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-plans/<uuid:pk>/coverage/",
        TestPlanViewSet.as_view({"get": "coverage"}),
        name="test-plan-coverage",
    ),
    # 用例库
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-cases/",
        TestCaseViewSet.as_view({"get": "list", "post": "create"}),
        name="test-cases",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-cases/<uuid:pk>/",
        TestCaseViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="test-cases",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-cases/<uuid:pk>/archive/",
        TestCaseViewSet.as_view({"post": "archive"}),
        name="test-case-archive",
    ),
    # 用例分组目录
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-suites/",
        TestSuiteFolderViewSet.as_view({"get": "list", "post": "create"}),
        name="test-suites",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-suites/<uuid:pk>/",
        TestSuiteFolderViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="test-suites",
    ),
    # 测试执行（独立视图集：列表/详情/一键提单；执行记录统一走计划 executions 动作创建）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-executions/",
        TestExecutionViewSet.as_view({"get": "list"}),
        name="test-executions",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-executions/<uuid:pk>/",
        TestExecutionViewSet.as_view(
            {"get": "retrieve", "patch": "partial_update", "delete": "destroy"}
        ),
        name="test-executions",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-executions/<uuid:pk>/raise-defect/",
        TestExecutionViewSet.as_view({"post": "raise_defect"}),
        name="test-execution-raise-defect",
    ),
    # 测试报告（聚合快照，列表/详情 + v2.1 生成/删除）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-reports/",
        TestReportViewSet.as_view({"get": "list", "post": "create"}),
        name="test-reports",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/test-reports/<uuid:pk>/",
        TestReportViewSet.as_view({"get": "retrieve", "delete": "destroy"}),
        name="test-reports",
    ),
]
