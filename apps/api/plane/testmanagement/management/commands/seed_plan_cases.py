"""为 demo 项目的「E2E 回归计划」补插 PlanCase 分配（T05 种子数据）。

幂等：已存在有效分配跳过；软删分配恢复。
运行方式（api 容器内）：
    python manage.py seed_plan_cases
    # 可指定目标：--workspace-slug / --project-identifier / --plan-name
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from plane.db.models import Project, Workspace
from plane.testmanagement.models import PlanCase, TestCase, TestPlan

_SAMPLE_CASES = [
    {
        "title": "登录功能-正确账号密码登录成功",
        "priority": "P0",
        "case_type": "功能",
        "steps": [
            {"order": 1, "action": "打开登录页", "expected": "展示登录表单"},
            {"order": 2, "action": "输入正确账号密码并提交", "expected": "跳转首页"},
        ],
    },
    {
        "title": "登录功能-错误密码提示",
        "priority": "P1",
        "case_type": "功能",
        "steps": [
            {"order": 1, "action": "输入错误密码提交", "expected": "提示密码错误"},
        ],
    },
    {
        "title": "支付接口-下单并支付成功",
        "priority": "P0",
        "case_type": "接口",
        "steps": [
            {"order": 1, "action": "调用下单接口", "expected": "返回订单号"},
            {"order": 2, "action": "调用支付接口", "expected": "支付成功回调"},
        ],
    },
    {
        "title": "支付接口-余额不足返回错误",
        "priority": "P1",
        "case_type": "接口",
        "steps": [
            {"order": 1, "action": "低余额账号发起支付", "expected": "返回余额不足"},
        ],
    },
    {
        "title": "退款流程-退款到账",
        "priority": "P2",
        "case_type": "功能",
        "steps": [
            {"order": 1, "action": "申请退款", "expected": "进入退款中"},
            {"order": 2, "action": "等待退款完成", "expected": "原路退回"},
        ],
    },
]


class Command(BaseCommand):
    """补插 PlanCase 分配种子命令。"""

    help = "为 demo 项目测试计划补插 PlanCase 分配（幂等）"

    def add_arguments(self, parser) -> None:
        """可选参数。"""
        parser.add_argument("--workspace-slug", type=str, default="demo-workspace-e2e")
        parser.add_argument("--project-identifier", type=str, default="DEMO")
        parser.add_argument("--plan-name", type=str, default="E2E 回归计划")

    def _resolve_project(self, slug: str, identifier: str) -> Project | None:
        """按 slug + identifier 定位 demo 项目。"""
        ws = Workspace.objects.filter(slug=slug).first()
        if ws is None:
            return None
        return Project.objects.filter(workspace=ws, identifier=identifier).first()

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        """执行种子逻辑。"""
        slug = options["workspace_slug"]
        identifier = options["project_identifier"]
        plan_name = options["plan_name"]

        project = self._resolve_project(slug, identifier)
        if project is None:
            self.stdout.write(
                self.style.WARNING(
                    f"未找到 demo 项目（workspace={slug}, identifier={identifier}），跳过。"
                )
            )
            return

        plan = TestPlan.objects.filter(
            project=project, name=plan_name
        ).first()
        if plan is None:
            plan = TestPlan.objects.create(
                project=project,
                name=plan_name,
                description="E2E 回归计划（种子数据）",
            )
            self.stdout.write(self.style.SUCCESS(f"已创建测试计划：{plan_name}"))

        # 若项目内没有用例，先补样例用例（便于前端联调）
        if not TestCase.objects.filter(project=project).exists():
            for sample in _SAMPLE_CASES:
                TestCase.objects.create(project=project, **sample)
            self.stdout.write(
                self.style.SUCCESS("项目内无用例，已补插 5 条样例用例。")
            )

        cases = list(
            TestCase.objects.filter(project=project, archived=False).order_by(
                "created_at"
            )
        )
        if not cases:
            self.stdout.write(self.style.WARNING("项目内没有可分配的用例。"))
            return

        created_count = 0
        restored_count = 0
        skipped_count = 0
        for idx, case in enumerate(cases):
            existing = PlanCase.all_objects.filter(plan=plan, case=case).first()
            if existing is not None:
                if existing.deleted_at is None:
                    skipped_count += 1
                    continue
                existing.deleted_at = None
                existing.save(update_fields=["deleted_at", "updated_at"])
                restored_count += 1
                continue
            PlanCase.objects.create(plan=plan, case=case, sort_order=idx)
            created_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"计划「{plan.name}」PlanCase 就绪：新增 {created_count}，"
                f"恢复 {restored_count}，已存在跳过 {skipped_count}，"
                f"当前共 {PlanCase.objects.filter(plan=plan).count()} 条分配。"
            )
        )
