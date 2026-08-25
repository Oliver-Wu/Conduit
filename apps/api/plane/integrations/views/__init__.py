"""集成视图导出。"""
from plane.integrations.views.jenkins_proxy import (
    JenkinsInstanceViewSet,
    JenkinsJobsProxyView,
    JenkinsJobBuildView,
    JenkinsJobLogsView,
)
from plane.integrations.views.github_gitlab_settings import GithubGitlabSettingsView

__all__ = [
    "JenkinsInstanceViewSet",
    "JenkinsJobsProxyView",
    "JenkinsJobBuildView",
    "JenkinsJobLogsView",
    "GithubGitlabSettingsView",
]
