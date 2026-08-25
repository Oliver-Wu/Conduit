"""GitHub / GitLab 配置页（简中化，复用 Plane 原生集成）。

v1 决策（见 ARCH 第 8 节项 8）：私有 GitLab 兼容降 P1，本版仅验证 SaaS
GitHub/GitLab。本视图仅提供配置页所需的「可读标签 / 引导文案」本地化元数据，
真实 OAuth / Webhook 逻辑沿用 Plane 原生 integrations 实现，不重复造轮子。
"""
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class GithubGitlabSettingsView(APIView):
    """返回 GitHub / GitLab 集成配置页的简中引导文案（静态元数据）。"""

    permission_classes = [AllowAny]

    def get(self, request, slug=None, project_id=None):
        """返回本地化配置项说明。"""
        data = {
            "providers": [
                {
                    "key": "github",
                    "name": "GitHub",
                    "description": "关联 GitHub 仓库，将提交 / PR / 分支自动关联到事项。",
                    "steps": [
                        "在工作区设置中创建 GitHub OAuth 应用并填入 Client ID / Secret",
                        "在项目集成页点击「授权 GitHub」完成 OAuth 绑定",
                        "选择需关联的仓库，开启提交与 PR 回链",
                    ],
                },
                {
                    "key": "gitlab",
                    "name": "GitLab（SaaS）",
                    "description": "关联 GitLab.com，将提交 / MR 自动关联到事项。",
                    "steps": [
                        "在 GitLab 创建 OAuth 应用并填入 Client ID / Secret",
                        "在项目集成页点击「授权 GitLab」完成 OAuth 绑定",
                        "选择需关联的仓库，开启提交与 MR 回链",
                    ],
                },
            ]
        }
        return Response(data)
