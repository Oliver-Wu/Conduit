"""失败用例一键提单到 Plane Issue（复用既有 Issue 创建链路）。

v1 决策（见 ARCH 第 8 节项 9）：不新建「缺陷」类型/状态机，失败用例直接
复用 Plane Issue（issue_type=bug），并在描述中回链 TestCase / Execution，
从而零成本获得状态机、指派、活动流、Webhook 等能力。

本实现严格对齐 Plane 官方 Issue 创建链路：
1. 通过默认 IssueType（ProjectIssueType.is_default 或兜底）确定事项类型；
2. 通过项目默认 State（default=True，非 triage）确定状态；
3. 以描述 HTML（description_html）写入回链信息（与官方序列化器一致）；
4. 创建后触发 issue_activity（活动流/通知）与 model_activity（Webhook）。
"""
import json
import logging

from django.core.serializers.json import DjangoJSONEncoder
from django.db.models import Q
from django.utils import timezone

from plane.db.models import Issue, IssueType, Project, State
from plane.bgtasks.issue_activities_task import issue_activity
from plane.bgtasks.webhook_task import model_activity
from plane.utils.host import base_host

logger = logging.getLogger("plane.testmanagement")


class IssueBridge:
    """将一条测试执行转换为 Plane 缺陷事项。"""

    def __init__(self, execution, user, request=None) -> None:
        """初始化。

        Args:
            execution: TestExecution 实例（结果为 fail/blocked 时调用）。
            user: 触发提单的用户。
            request: 可选的 DRF Request，用于生成回链 origin 与活动流。
        """
        self.execution = execution
        self.user = user
        self.request = request

    def _build_description_html(self, case, project) -> str:
        """构建缺陷描述（HTML），回链用例与执行。"""
        lines = [
            "<h3>自动提单（测试管理）</h3>",
            "<ul>",
            f"<li>关联用例：{case.title if case else '-'}</li>",
            f"<li>用例类型：{case.case_type if case else '-'} / 优先级：{case.priority if case else '-'}</li>",
            f"<li>执行结果：{self.execution.result}</li>",
            f"<li>执行备注：{self.execution.comment or '无'}</li>",
            "</ul>",
        ]
        # 回链用例（仅当有可用前端地址时）
        if case:
            lines.append(f"<p>用例链接：<a href='/case/{case.id}'>查看用例</a></p>")
        return "\n".join(lines)

    def create_bug(self) -> object:
        """创建缺陷 Issue 并返回其主键。

        走 Plane 官方 Issue 创建链路：默认类型 + 默认状态 + 活动流 + Webhook。

        Returns:
            UUID: 新建 Issue 的主键。
        """
        plan = self.execution.plan
        project = Project.objects.filter(pk=plan.project_id).first()
        if project is None:
            raise ValueError("测试计划未关联有效项目，无法提单")

        # 1. 确定事项类型：优先项目默认 IssueType，否则回退项目首个启用类型
        issue_type = (
            IssueType.objects.filter(
                project_issue_types__project_id=project.id,
                project_issue_types__deleted_at__isnull=True,
                is_default=True,
            )
            .exclude(Q(is_active=False))
            .first()
        )
        if issue_type is None:
            issue_type = (
                IssueType.objects.filter(
                    project_issue_types__project_id=project.id,
                    project_issue_types__deleted_at__isnull=True,
                )
                .exclude(Q(is_active=False))
                .first()
            )

        # 2. 确定状态：项目默认 State（非 triage），否则首个非 triage 状态
        state = (
            State.objects.exclude(is_triage=True)
            .filter(project=project, default=True, deleted_at__isnull=True)
            .first()
        )
        if state is None:
            state = (
                State.objects.exclude(is_triage=True)
                .filter(project=project, deleted_at__isnull=True)
                .first()
            )

        # 3. 创建 Issue（官方链路核心）
        issue = Issue.objects.create(
            project=project,
            workspace=project.workspace,
            type=issue_type,
            state=state,
            name=f"[测试缺陷] {self.execution.case.title if self.execution.case else '未知用例'}",
            description_html=self._build_description_html(self.execution.case, project),
            priority="high",
            created_by=self.user,
            updated_by=self.user,
        )

        # 4. 触发活动流（IssueActivity / 通知）
        origin = ""
        try:
            if self.request is not None:
                origin = base_host(request=self.request, is_app=True)
        except Exception:  # pragma: no cover
            logger.warning("base_host 计算失败，活动流 origin 留空", exc_info=True)

        issue_activity.delay(
            type="issue.activity.created",
            requested_data=json.dumps(
                {
                    "name": issue.name,
                    "description_html": issue.description_html,
                    "priority": issue.priority,
                    "type": str(issue.type_id) if issue.type_id else None,
                    "state": str(issue.state_id) if issue.state_id else None,
                },
                cls=DjangoJSONEncoder,
            ),
            actor_id=str(self.user.id),
            issue_id=str(issue.id),
            project_id=str(project.id),
            current_instance=None,
            epoch=int(timezone.now().timestamp()),
            notification=True,
            origin=origin,
        )

        # 5. 触发 Webhook 事件（model_activity）
        try:
            model_activity.delay(
                model_name="issue",
                model_id=str(issue.id),
                requested_data={
                    "name": issue.name,
                    "description_html": issue.description_html,
                    "priority": issue.priority,
                },
                current_instance=None,
                actor_id=self.user.id,
                slug=project.workspace.slug,
                origin=origin,
            )
        except Exception:  # pragma: no cover
            logger.warning("model_activity 调度失败（Webhook 不影响提单主流程）", exc_info=True)

        return issue.id
