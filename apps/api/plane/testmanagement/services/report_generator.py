"""测试报告聚合与 PDF 生成（v2 口径 + v2.1 命名快照）。

口径统一（架构文档 §2.4，硬约束）：
- total       = 已分配用例数（PlanCase 数）；
- executed    = 已分配用例中有 ≥1 条执行记录的**去重用例数**；
- progress    = executed / total * 100（回答"做了多少"）；
- pass_rate   = passed / executed * 100（回答"做得怎样"，分母=已执行）；
- 各结果计数  = 每用例取**最新一条**执行结果后计数；
- distributions = 按优先级 / 类型的结果分布（快照自包含）。

快照落法（§2.3）：
- 触发点 A：POST executions 成功后自动 snapshot()；
- 触发点 B：PDF 生成后 snapshot(pdf_url=...)；
- 触发点 C：纯聚合 GET 不落快照；
- 去重窗口：30 分钟内六元组 (total, passed, failed, blocked, skipped, na)
  完全相同则更新而非新增。

v2.1 扩展：
- snapshot() 支持 name 参数（默认名回退 + 去重更新路径回填空 name）；
- 新增 generate_named_snapshot()：手动生成命名快照（POST /test-reports/），
  不走 30 分钟去重窗口（用户显式动作必须产生新行），PDF 可选；
- build_pdf() 增加 persist_snapshot 参数（默认 True 保持触发点 B 行为；
  False 供手动流程复用，不重复落快照）。
"""
import logging
from collections import Counter, OrderedDict
from datetime import timedelta

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.utils import timezone

from plane.testmanagement.models import PlanCase, TestExecution, TestReport

# 结果中文映射，供 PDF 展示。
_RESULT_LABELS = {
    "pass": "通过",
    "fail": "失败",
    "blocked": "阻塞",
    "skip": "跳过",
    "na": "不适用",
}
# 结果值 -> 分布桶字段名（输出字段为 passed/skipped，与结果值不同）。
_RESULT_BUCKET_KEY = {
    "pass": "passed",
    "fail": "failed",
    "blocked": "blocked",
    "skip": "skipped",
    "na": "na",
}
# 结果顺序，保证分布输出稳定。
_RESULT_ORDER = ["pass", "fail", "blocked", "skip", "na"]

logger = logging.getLogger(__name__)


def _default_report_name(plan, when) -> str:
    """生成默认报告名：``{plan.name} {YYYY-MM-DD HH:mm} 报告``。

    Args:
        plan: TestPlan 实例。
        when: 时间（timezone.now() 或快照 generated_at）。

    Returns:
        str: 默认报告名。
    """
    stamp = when.strftime("%Y-%m-%d %H:%M") if when else ""
    return f"{plan.name} {stamp} 报告"


class ReportGenerator:
    """测试报告生成器（v2：以 PlanCase 分配为基准）。"""

    def __init__(self, plan) -> None:
        """初始化。

        Args:
            plan: TestPlan 实例。
        """
        self.plan = plan

    def latest_report(self):
        """返回该计划最新的报告快照（无则 None）。

        v2 起 TestReport 为 OneToMany（related_name="reports"），
        取代旧版 `plan.report`（OneToOne）反查。

        Returns:
            TestReport | None
        """
        return (
            TestReport.objects.filter(plan=self.plan)
            .order_by("-generated_at", "-created_at")
            .first()
        )

    def _latest_per_case(self, assigned_case_ids):
        """按 created_at 升序遍历执行记录，返回 {case_id: 最新执行}。

        Args:
            assigned_case_ids: 已分配用例 id 集合。

        Returns:
            dict: case_id -> TestExecution（每用例最新一条）。
        """
        latest: dict = {}
        executions = TestExecution.objects.filter(plan=self.plan).select_related(
            "case", "linked_issue"
        )
        # 默认 manager 已过滤软删除；升序遍历保证后写覆盖（即最新）。
        for execution in executions.order_by("created_at").iterator(chunk_size=500):
            if execution.case_id in assigned_case_ids:
                latest[execution.case_id] = execution
        return latest

    def _build_distributions(self, plan_cases, latest_per_case) -> dict:
        """构建按优先级 / 按类型的结果分布。

        Args:
            plan_cases: PlanCase 查询集（已 select_related case）。
            latest_per_case: 每用例最新执行。

        Returns:
            dict: {"by_priority": {...}, "by_type": {...}}
        """
        by_priority: "OrderedDict[str, dict]" = OrderedDict()
        by_type: "OrderedDict[str, dict]" = OrderedDict()

        def bucket(group: "OrderedDict[str, dict]", key: str) -> dict:
            """取或建分组桶。"""
            if key not in group:
                group[key] = {
                    "total": 0,
                    "executed": 0,
                    "passed": 0,
                    "failed": 0,
                    "blocked": 0,
                    "skipped": 0,
                    "na": 0,
                }
            return group[key]

        for pc in plan_cases:
            case = pc.case
            priority = case.priority if case else "P3"
            case_type = case.case_type if case else "功能"
            p_bucket = bucket(by_priority, priority)
            t_bucket = bucket(by_type, case_type)
            p_bucket["total"] += 1
            t_bucket["total"] += 1

            execution = latest_per_case.get(pc.case_id)
            if execution is None:
                continue
            p_bucket["executed"] += 1
            t_bucket["executed"] += 1
            bucket_key = _RESULT_BUCKET_KEY.get(execution.result, "na")
            p_bucket[bucket_key] += 1
            t_bucket[bucket_key] += 1

        return {"by_priority": dict(by_priority), "by_type": dict(by_type)}

    def aggregate(self) -> dict:
        """聚合计划执行结果（v2 口径）。

        Returns:
            dict: 含 total/executed/progress/pass_rate/各结果计数/
                  failed_cases/trend/distributions/pdf_url。
        """
        plan_cases = PlanCase.objects.filter(plan=self.plan).select_related("case")
        total = plan_cases.count()
        assigned_case_ids = set(plan_cases.values_list("case_id", flat=True))

        latest_per_case = self._latest_per_case(assigned_case_ids)
        executed = len(latest_per_case)
        counts = Counter(
            execution.result for execution in latest_per_case.values()
        )
        passed = counts.get("pass", 0)
        failed = counts.get("fail", 0)
        blocked = counts.get("blocked", 0)
        skipped = counts.get("skip", 0)
        na = counts.get("na", 0)

        pass_rate = round(passed / executed * 100, 2) if executed else 0.0
        progress = round(executed / total * 100, 2) if total else 0.0
        not_executed = total - executed

        failed_cases = [
            {
                "execution_id": str(execution.id),
                "case_id": str(case_id),
                "case_title": execution.case.title if execution.case else "",
                "result": _RESULT_LABELS.get(execution.result, execution.result),
                "comment": execution.comment,
                "linked_issue_id": (
                    str(execution.linked_issue_id)
                    if execution.linked_issue_id
                    else None
                ),
            }
            for case_id, execution in latest_per_case.items()
            if execution.result in ("fail", "blocked")
        ]

        distributions = self._build_distributions(plan_cases, latest_per_case)

        # 趋势：TestReport 快照序列（按 generated_at 升序）。
        # 快照未单独存 executed/progress，但 executed = passed+failed+blocked+skipped+na，
        # progress = executed/total，可由快照自身推导。
        snapshots = TestReport.objects.filter(plan=self.plan).order_by("generated_at")
        trend = []
        for snapshot in snapshots:
            snapshot_executed = (
                snapshot.passed
                + snapshot.failed
                + snapshot.blocked
                + snapshot.skipped
                + snapshot.na
            )
            snapshot_progress = (
                round(snapshot_executed / snapshot.total * 100, 2)
                if snapshot.total
                else 0.0
            )
            trend.append(
                {
                    "generated_at": snapshot.generated_at.isoformat(),
                    "pass_rate": snapshot.pass_rate,
                    "progress": snapshot_progress,
                    "total": snapshot.total,
                }
            )

        latest = self.latest_report()
        pdf_url = latest.pdf_url if latest else ""

        return {
            "plan_id": str(self.plan.id),
            "total": total,
            "executed": executed,
            "not_executed": not_executed,
            "progress": progress,
            "pass_rate": pass_rate,
            "passed": passed,
            "failed": failed,
            "blocked": blocked,
            "skipped": skipped,
            "na": na,
            "failed_cases": failed_cases,
            "distributions": distributions,
            "trend": trend,
            "pdf_url": pdf_url,
        }

    def coverage_by_module(self) -> list:
        """按 module 聚合覆盖度（P1，架构文档 §3.3 /coverage/）。

        Returns:
            list: [{module_id, module_name, total, executed, pass_rate}]。
        """
        plan_cases = PlanCase.objects.filter(plan=self.plan).select_related(
            "case", "case__module"
        )
        assigned_case_ids = set(plan_cases.values_list("case_id", flat=True))
        latest_per_case = self._latest_per_case(assigned_case_ids)

        groups: "OrderedDict[str, dict]" = OrderedDict()
        for pc in plan_cases:
            module = pc.case.module if pc.case else None
            key = str(module.id) if module else "none"
            if key not in groups:
                groups[key] = {
                    "module_id": str(module.id) if module else None,
                    "module_name": module.name if module else "未关联模块",
                    "total": 0,
                    "executed": 0,
                    "passed": 0,
                }
            group = groups[key]
            group["total"] += 1
            execution = latest_per_case.get(pc.case_id)
            if execution is None:
                continue
            group["executed"] += 1
            if execution.result == "pass":
                group["passed"] += 1

        coverage = []
        for group in groups.values():
            group["pass_rate"] = (
                round(group["passed"] / group["executed"] * 100, 2)
                if group["executed"]
                else 0.0
            )
            coverage.append(group)
        return coverage

    def snapshot(self, user=None, pdf_url: str = "", name: str = "") -> TestReport:
        """落一条报告快照（30 分钟相同指标去重窗口）。

        触发点 A（执行提交后）与触发点 B（PDF 生成后）共用；
        纯聚合 GET 不调用本方法。

        v2.1 变更：
        - 新增 name 参数：创建分支用 name 或默认名；
        - 去重更新分支不改 name（保留首条快照名），但若旧数据 name 为空则回填默认名。

        Args:
            user: 触发生成的用户（generated_by）。
            pdf_url: 若为 PDF 生成触发，附带 PDF 链接。
            name: 命名（手动生成时传入；为空则用默认名）。

        Returns:
            TestReport: 新建或更新后的快照。
        """
        metrics = self.aggregate()
        six_tuple = (
            metrics["total"],
            metrics["passed"],
            metrics["failed"],
            metrics["blocked"],
            metrics["skipped"],
            metrics["na"],
        )
        now = timezone.now()
        latest = self.latest_report()

        if latest is not None and latest.generated_at is not None:
            within_window = (now - latest.generated_at) <= timedelta(minutes=30)
            current_six = (
                latest.total,
                latest.passed,
                latest.failed,
                latest.blocked,
                latest.skipped,
                latest.na,
            )
            if within_window and current_six == six_tuple:
                # 相同指标：更新而非新增（保留 generated_at，刷新 pdf_url/分布/生成人）。
                latest.pdf_url = pdf_url or latest.pdf_url
                latest.distributions = metrics["distributions"]
                latest.generated_by = user or latest.generated_by
                # 去重更新路径不改 name；旧数据 name 为空则回填默认名。
                if not latest.name:
                    latest.name = _default_report_name(self.plan, latest.generated_at)
                latest.save(
                    update_fields=[
                        "pdf_url",
                        "distributions",
                        "generated_by",
                        "name",
                        "updated_at",
                    ]
                )
                return latest

        return TestReport.objects.create(
            plan=self.plan,
            generated_by=user,
            name=name or _default_report_name(self.plan, now),
            pass_rate=metrics["pass_rate"],
            total=metrics["total"],
            passed=metrics["passed"],
            failed=metrics["failed"],
            blocked=metrics["blocked"],
            skipped=metrics["skipped"],
            na=metrics["na"],
            pdf_url=pdf_url,
            distributions=metrics["distributions"],
        )

    def generate_named_snapshot(
        self,
        user=None,
        name: str = "",
        remark: str = "",
        include_trend: bool = True,
        include_pdf: bool = False,
    ) -> TestReport:
        """手动生成命名快照（POST /test-reports/，v2.1 核心新增）。

        与自动落点（触发点 A/B）的差别：
        - **不走 30 分钟去重窗口**：用户显式生成报告，必须产生一条新快照；
        - include_pdf=True：先落 JSON 快照，再 build_pdf(persist_snapshot=False)
          回填 pdf_url；PDF 失败仅记 warning，JSON 快照保留（允许仅 JSON 快照）。

        Args:
            user: 生成人。
            name: 命名（为空用默认名 ``{plan.name} {time} 报告``）。
            remark: 备注（可选）。
            include_trend: 是否含趋势折线（快照自描述，前端详情渲染开关）。
            include_pdf: 是否同时生成 PDF。

        Returns:
            TestReport: 新建的命名快照。
        """
        metrics = self.aggregate()
        report = TestReport.objects.create(
            plan=self.plan,
            generated_by=user,
            name=name or _default_report_name(self.plan, timezone.now()),
            remark=remark or "",
            include_trend=include_trend,
            pass_rate=metrics["pass_rate"],
            total=metrics["total"],
            passed=metrics["passed"],
            failed=metrics["failed"],
            blocked=metrics["blocked"],
            skipped=metrics["skipped"],
            na=metrics["na"],
            distributions=metrics["distributions"],
        )
        if include_pdf:
            try:
                url = self.build_pdf(user=user, persist_snapshot=False)
                report.pdf_url = url
                report.save(update_fields=["pdf_url", "updated_at"])
            except Exception:
                # 决策 4：允许仅 JSON 快照；PDF 失败不阻断命名快照。
                logger.warning("生成报告时 PDF 失败，JSON 快照保留", exc_info=True)
        return report

    def build_pdf(self, user=None, persist_snapshot: bool = True) -> str:
        """生成测试报告 PDF 并写入存储，返回可访问 URL。

        v2：生成后落一条报告快照（触发点 B），不再 update_or_create 单条。
        v2.1：persist_snapshot=False 时不落快照（供 generate_named_snapshot 复用）。

        Args:
            user: 触发生成的用户（用于记录 generated_by）。
            persist_snapshot: 是否落快照（默认 True 保持触发点 B 行为）。

        Returns:
            str: PDF 访问链接。
        """
        try:
            from reportlab.lib.pagesizes import A4
            from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
            from reportlab.platypus import (
                SimpleDocTemplate,
                Paragraph,
                Spacer,
                Table,
            )
        except ImportError:  # pragma: no cover
            raise RuntimeError("reportlab 未安装，无法生成 PDF")

        metrics = self.aggregate()
        from io import BytesIO

        stream = BytesIO()
        doc = SimpleDocTemplate(stream, pagesize=A4)
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "TitleCn", parent=styles["Title"], fontSize=18
        )
        elements = [
            Paragraph("测试报告", title_style),
            Spacer(1, 12),
            Paragraph(f"计划：{self.plan.name}", styles["Heading2"]),
            Spacer(1, 8),
        ]
        summary = [
            ["通过率", f"{metrics['pass_rate']}%"],
            ["用例总数（已分配）", str(metrics["total"])],
            ["已执行", str(metrics["executed"])],
            ["未执行", str(metrics["not_executed"])],
            ["进度", f"{metrics['progress']}%"],
            ["通过", str(metrics["passed"])],
            ["失败", str(metrics["failed"])],
            ["阻塞", str(metrics["blocked"])],
            ["跳过", str(metrics["skipped"])],
            ["不适用", str(metrics["na"])],
        ]
        elements.append(Table(summary, hAlign="LEFT"))
        elements.append(Spacer(1, 12))
        if metrics["failed_cases"]:
            elements.append(Paragraph("失败用例清单", styles["Heading3"]))
            rows = [["用例", "结果", "关联缺陷"]]
            for fc in metrics["failed_cases"]:
                rows.append(
                    [
                        fc["case_title"],
                        fc["result"],
                        fc["linked_issue_id"] or "-",
                    ]
                )
            elements.append(Table(rows, hAlign="LEFT"))

        doc.build(elements)
        pdf_bytes = stream.getvalue()

        # 写入 Plane 存储（prod 为 S3/MinIO，dev 为本地）
        key = f"test-reports/{self.plan.id}.pdf"
        default_storage.save(key, ContentFile(pdf_bytes))
        try:
            url = default_storage.url(key)
        except Exception:  # pragma: no cover
            url = f"/storage/{key}"

        # 落报告快照（触发点 B）；persist_snapshot=False 时由调用方自己管理快照。
        if persist_snapshot:
            self.snapshot(user=user, pdf_url=url)
        return url
