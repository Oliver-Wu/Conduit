# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

"""集成应用路由（挂载于 /api/v1/workspaces/{slug}/projects/{project_id}/）。

GitHub/GitLab 复用 Plane 原生 `/api/v1/integrations/...`（已存在）；
本文件仅追加 Jenkins 相关路由（实例配置 + 代理转发 + webhook 接收），
均带 `integrations/` 前缀。
"""
from django.urls import path

from plane.integrations.views import (
    JenkinsInstanceViewSet,
    JenkinsJobsProxyView,
    JenkinsJobBuildView,
    JenkinsJobLogsView,
    GithubGitlabSettingsView,
)
from plane.integrations.webhook import JenkinsWebhookReceiverView

urlpatterns = [
    # Jenkins 实例配置
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/integrations/jenkins/instances/",
        JenkinsInstanceViewSet.as_view({"get": "list", "post": "create"}),
        name="jenkins-instances",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/integrations/jenkins/instances/<uuid:pk>/",
        JenkinsInstanceViewSet.as_view(
            {
                "get": "retrieve",
                "patch": "partial_update",
                "delete": "destroy",
            }
        ),
        name="jenkins-instances",
    ),
    # Jenkins 代理（组件化展示数据源）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/integrations/jenkins/jobs/",
        JenkinsJobsProxyView.as_view(),
        name="jenkins-jobs",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/integrations/jenkins/jobs/<str:name>/build/",
        JenkinsJobBuildView.as_view(),
        name="jenkins-job-build",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/integrations/jenkins/jobs/<str:name>/logs/",
        JenkinsJobLogsView.as_view(),
        name="jenkins-job-logs",
    ),
    # GitHub / GitLab 配置页简中引导文案
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/integrations/github-gitlab/settings/",
        GithubGitlabSettingsView.as_view(),
        name="github-gitlab-settings",
    ),
    # 连接器主动推送（可选实时性）
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/integrations/jenkins/webhook/",
        JenkinsWebhookReceiverView.as_view(),
        name="jenkins-webhook",
    ),
]
