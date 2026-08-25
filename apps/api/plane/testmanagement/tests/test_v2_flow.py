"""测试管理模块 v2 后端自测（T05）。

覆盖要点（架构文档 §2/§3）：
- PlanCase 模型关系 / unique_together / 软删不级联执行历史；
- 分配幂等（重复 case_ids 跳过 / 软删后重新分配恢复）；
- 口径公式（total=PlanCase 数、executed 去重、progress 与 pass_rate 解耦、
  每用例取最新一条执行）；
- 用例库 q 关键词搜索 + label 过滤；
- 执行提交后自动落报告快照（30 分钟相同六元组去重）；
- executed_at auto_now_add（改判不更新）；
- raise-defect 后 linked_issue 写入；
- 计划详情 assigned_count / executed_count / progress；
- /coverage/ 按 module 聚合。
"""
import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from plane.app.permissions.project import ROLE
from plane.db.models import (
    IssueType,
    Project,
    ProjectMember,
    State,
    User,
    Workspace,
    WorkspaceMember,
)
from plane.db.models.issue_type import ProjectIssueType
from plane.testmanagement.models import (
    PlanCase,
    TestCase,
    TestExecution,
    TestPlan,
    TestReport,
)


@pytest.fixture
def tm_env(db):
    """测试环境：用户 + 工作区 + 项目 + 项目成员 + 鉴权客户端。"""
    user = User.objects.create(
        username="tm-tester", email="tm-tester@local.dev", is_active=True
    )
    user.set_password("tm-pass")
    user.save()
    workspace = Workspace.objects.create(
        slug="tm-ws", name="TM Workspace", owner=user
    )
    WorkspaceMember.objects.create(
        workspace=workspace, member=user, role=ROLE.ADMIN.value, is_active=True
    )
    project = Project.objects.create(
        identifier="TM",
        workspace=workspace,
        name="TM Project",
        network=2,
        created_by=user,
    )
    ProjectMember.objects.create(
        project=project, member=user, role=ROLE.ADMIN.value, is_active=True
    )
    client = APIClient()
    client.force_authenticate(user=user)
    return {
        "user": user,
        "workspace": workspace,
        "project": project,
        "client": client,
        "base": f"/api/v1/workspaces/{workspace.slug}/projects/{project.id}",
    }


@pytest.fixture
def plan(tm_env):
    """一个测试计划。"""
    return TestPlan.objects.create(
        project=tm_env["project"], name="回归计划", description="v2 自测"
    )


def _make_case(tm_env, title="登录流程测试", priority="P1", case_type="功能", module=None):
    """快捷创建用例。"""
    return TestCase.objects.create(
        project=tm_env["project"],
        title=title,
        priority=priority,
        case_type=case_type,
        module=module,
    )


def _assign(client, base, plan_id, case_ids):
    """快捷批量分配用例。"""
    return client.post(
        f"{base}/test-plans/{plan_id}/cases/",
        {"case_ids": [str(cid) for cid in case_ids]},
        format="json",
    )


def _execute(client, base, plan_id, case_id, result="pass", comment=""):
    """快捷记录一次执行。"""
    return client.post(
        f"{base}/test-plans/{plan_id}/executions/",
        {"case_id": str(case_id), "result": result, "comment": comment},
        format="json",
    )


# ---------- 模型关系 ----------

@pytest.mark.django_db
def test_plancase_unique_and_soft_delete(tm_env, plan):
    """PlanCase (plan, case) 唯一；软删后默认 manager 不可见。"""
    c1 = _make_case(tm_env, "用例A")
    c2 = _make_case(tm_env, "用例B")
    PlanCase.objects.create(plan=plan, case=c1)
    PlanCase.objects.create(plan=plan, case=c2)
    assert PlanCase.objects.filter(plan=plan).count() == 2
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            PlanCase.objects.create(plan=plan, case=c1)

    pc = PlanCase.objects.get(plan=plan, case=c1)
    pc.delete()  # 软删
    assert PlanCase.objects.filter(plan=plan).count() == 1
    assert PlanCase.all_objects.filter(plan=plan).count() == 2


@pytest.mark.django_db
def test_plancase_delete_keeps_execution_history(tm_env, plan):
    """删除 PlanCase 不删除执行历史（执行历史是审计证据）。"""
    c1 = _make_case(tm_env, "用例A")
    PlanCase.objects.create(plan=plan, case=c1)
    _execute(tm_env["client"], tm_env["base"], plan.id, c1.id, result="pass")
    assert TestExecution.objects.filter(plan=plan).count() == 1

    pc = PlanCase.objects.get(plan=plan, case=c1)
    pc.delete()
    assert TestExecution.objects.filter(plan=plan).count() == 1


@pytest.mark.django_db
def test_executed_at_not_updated_on_patch(tm_env, plan):
    """executed_at=auto_now_add：改判不更新执行时间。"""
    c1 = _make_case(tm_env, "用例A")
    execution = TestExecution.objects.create(
        plan=plan, case=c1, result="pass", executed_by=tm_env["user"]
    )
    original = execution.executed_at
    resp = tm_env["client"].patch(
        f"{tm_env['base']}/test-executions/{execution.id}/",
        {"result": "fail", "comment": "改判"},
        format="json",
    )
    assert resp.status_code == 200
    execution.refresh_from_db()
    assert execution.executed_at == original
    assert execution.result == "fail"


# ---------- 分配幂等 ----------

@pytest.mark.django_db
def test_assignment_idempotent_and_restore(tm_env, plan):
    """批量分配幂等：重复提交跳过；软删后重新分配恢复。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "用例A")
    c2 = _make_case(tm_env, "用例B")

    resp = _assign(client, base, plan.id, [c1.id, c2.id])
    assert resp.status_code == 201
    assert len(resp.json()) == 2

    # 重复分配 → 跳过，返回空列表，总数不变
    resp2 = _assign(client, base, plan.id, [c1.id, c2.id])
    assert resp2.status_code == 201
    assert resp2.json() == []
    assert PlanCase.objects.filter(plan=plan).count() == 2

    # 移除 c1（软删）→ 重新分配 c1 → 恢复原记录
    pc = PlanCase.objects.get(plan=plan, case=c1)
    resp_del = client.delete(f"{base}/test-plans/{plan.id}/cases/{pc.id}/")
    assert resp_del.status_code == 204
    assert PlanCase.objects.filter(plan=plan).count() == 1

    resp3 = _assign(client, base, plan.id, [c1.id])
    assert resp3.status_code == 201
    assert len(resp3.json()) == 1
    assert PlanCase.objects.filter(plan=plan, case=c1).exists()


@pytest.mark.django_db
def test_assign_rejects_foreign_case(tm_env, plan):
    """分配不属于当前项目的用例 → 400。"""
    client, base = tm_env["client"], tm_env["base"]
    other_user = User.objects.create(
        username="other-user", email="other@local.dev", is_active=True
    )
    other_ws = Workspace.objects.create(slug="other-ws", name="Other", owner=other_user)
    other_proj = Project.objects.create(
        identifier="OTH", workspace=other_ws, name="Other Project", network=2
    )
    foreign_case = TestCase.objects.create(project=other_proj, title="外部用例")
    resp = _assign(client, base, plan.id, [foreign_case.id])
    assert resp.status_code == 400


# ---------- 口径公式 ----------

@pytest.mark.django_db
def test_report_metrics_formula(tm_env, plan):
    """total=已分配用例数；executed=有执行的去重用例数；progress/pass_rate 解耦。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    c2 = _make_case(tm_env, "支付")
    c3 = _make_case(tm_env, "退款")
    _assign(client, base, plan.id, [c1.id, c2.id, c3.id])

    _execute(client, base, plan.id, c1.id, result="pass")
    _execute(client, base, plan.id, c2.id, result="fail")

    resp = client.get(f"{base}/test-plans/{plan.id}/report/")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 3
    assert data["executed"] == 2
    assert data["not_executed"] == 1
    assert data["progress"] == round(2 / 3 * 100, 2)
    assert data["pass_rate"] == 50.0
    assert data["passed"] == 1
    assert data["failed"] == 1
    assert data["blocked"] == 0
    assert data["skipped"] == 0
    assert data["na"] == 0
    assert len(data["failed_cases"]) == 1
    assert data["failed_cases"][0]["case_id"] == str(c2.id)
    assert data["distributions"]["by_priority"]["P1"]["total"] == 3
    assert data["distributions"]["by_type"]["功能"]["executed"] == 2


@pytest.mark.django_db
def test_latest_execution_per_case(tm_env, plan):
    """每用例取最新一条执行：pass 后被改判为 fail → 只计 fail。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    _assign(client, base, plan.id, [c1.id])

    _execute(client, base, plan.id, c1.id, result="pass")
    _execute(client, base, plan.id, c1.id, result="fail", comment="改判")

    data = client.get(f"{base}/test-plans/{plan.id}/report/").json()
    assert data["executed"] == 1
    assert data["passed"] == 0
    assert data["failed"] == 1
    assert len(data["failed_cases"]) == 1


@pytest.mark.django_db
def test_report_empty_plan_zero_progress(tm_env, plan):
    """无分配计划：total=0、progress=0、pass_rate=0，不除零。"""
    data = tm_env["client"].get(
        f"{tm_env['base']}/test-plans/{plan.id}/report/"
    ).json()
    assert data["total"] == 0
    assert data["executed"] == 0
    assert data["progress"] == 0.0
    assert data["pass_rate"] == 0.0


# ---------- 用例库搜索 ----------

@pytest.mark.django_db
def test_case_q_search_and_label_filter(tm_env):
    """q 标题关键词搜索 + label 过滤组合生效。"""
    client, base = tm_env["client"], tm_env["base"]
    c_login = _make_case(tm_env, "登录流程测试")
    c_pay = _make_case(tm_env, "支付流程测试")
    from plane.testmanagement.models import TestCaseLabel

    TestCaseLabel.objects.create(case=c_login, label="smoke")

    resp = client.get(f"{base}/test-cases/?q=登录")
    assert resp.status_code == 200
    ids = {item["id"] for item in resp.json()}
    assert str(c_login.id) in ids
    assert str(c_pay.id) not in ids

    resp2 = client.get(f"{base}/test-cases/?label=smoke")
    ids2 = {item["id"] for item in resp2.json()}
    assert str(c_login.id) in ids2
    assert str(c_pay.id) not in ids2


# ---------- 执行过滤 ----------

@pytest.mark.django_db
def test_execution_filters(tm_env, plan):
    """执行历史可按 plan/case_id/result 过滤。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    c2 = _make_case(tm_env, "支付")
    _execute(client, base, plan.id, c1.id, result="pass")
    _execute(client, base, plan.id, c2.id, result="fail")

    resp = client.get(
        f"{base}/test-executions/?plan={plan.id}&case_id={c1.id}&result=pass"
    )
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["case_id"] == str(c1.id)


# ---------- 快照去重 ----------

@pytest.mark.django_db
def test_snapshot_dedup_window(tm_env, plan):
    """执行提交自动落快照；30 分钟相同六元组更新而非新增。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    c2 = _make_case(tm_env, "支付")
    _assign(client, base, plan.id, [c1.id, c2.id])

    _execute(client, base, plan.id, c1.id, result="pass")
    assert TestReport.objects.filter(plan=plan).count() == 1

    # 不同指标（c2 也 pass）→ 新快照
    _execute(client, base, plan.id, c2.id, result="pass")
    assert TestReport.objects.filter(plan=plan).count() == 2

    # 相同指标（c2 再执行一次 pass）→ 去重窗口内更新，不新增
    _execute(client, base, plan.id, c2.id, result="pass")
    assert TestReport.objects.filter(plan=plan).count() == 2

    # 指标变化（c1 改判 fail）→ 新快照
    _execute(client, base, plan.id, c1.id, result="fail")
    assert TestReport.objects.filter(plan=plan).count() == 3


@pytest.mark.django_db
def test_report_get_does_not_create_snapshot(tm_env, plan):
    """纯聚合 GET 不落快照（触发点 C）。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    _assign(client, base, plan.id, [c1.id])
    client.get(f"{base}/test-plans/{plan.id}/report/")
    client.get(f"{base}/test-plans/{plan.id}/report/")
    assert TestReport.objects.filter(plan=plan).count() == 0


# ---------- 报告快照列表 ----------

@pytest.mark.django_db
def test_report_list_plan_filter(tm_env, plan):
    """GET /test-reports/?plan= 过滤快照历史。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    _assign(client, base, plan.id, [c1.id])
    _execute(client, base, plan.id, c1.id, result="pass")

    resp = client.get(f"{base}/test-reports/?plan={plan.id}")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["plan"] == str(plan.id)
    assert "distributions" in data[0]
    assert data[0]["distributions"]["by_priority"]


# ---------- 一键提单 ----------

@pytest.mark.django_db
def test_raise_defect_links_issue(tm_env, plan, monkeypatch):
    """失败执行一键提单后 linked_issue 写入。"""
    from unittest.mock import patch

    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    _assign(client, base, plan.id, [c1.id])
    execution = TestExecution.objects.create(
        plan=plan, case=c1, result="fail", executed_by=tm_env["user"]
    )

    IssueType.objects.create(workspace=tm_env["workspace"], name="Bug", is_default=True)
    ProjectIssueType.objects.create(
        project=tm_env["project"],
        issue_type=IssueType.objects.get(workspace=tm_env["workspace"], name="Bug"),
        is_default=True,
    )
    State.objects.create(
        project=tm_env["project"], name="Todo", color="#000000", default=True
    )

    with patch(
        "plane.bgtasks.issue_activities_task.issue_activity.delay"
    ), patch("plane.bgtasks.webhook_task.model_activity.delay"):
        resp = client.post(f"{base}/test-executions/{execution.id}/raise-defect/")
    assert resp.status_code == 201
    assert resp.json()["linked_issue_id"] is not None
    execution.refresh_from_db()
    assert execution.linked_issue_id is not None


# ---------- 计划详情 / 分配列表 ----------

@pytest.mark.django_db
def test_plan_detail_counts(tm_env, plan):
    """计划详情返回 assigned_count / executed_count / progress（实时）。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    c2 = _make_case(tm_env, "支付")
    _assign(client, base, plan.id, [c1.id, c2.id])
    _execute(client, base, plan.id, c1.id, result="pass")

    resp = client.get(f"{base}/test-plans/{plan.id}/")
    assert resp.status_code == 200
    data = resp.json()
    assert data["assigned_count"] == 2
    assert data["executed_count"] == 1
    assert data["progress"] == 50.0


@pytest.mark.django_db
def test_plan_cases_list_with_latest_execution(tm_env, plan):
    """计划已分配用例列表含用例详情与 latest_execution。"""
    client, base = tm_env["client"], tm_env["base"]
    c1 = _make_case(tm_env, "登录")
    _assign(client, base, plan.id, [c1.id])
    _execute(client, base, plan.id, c1.id, result="pass")

    resp = client.get(f"{base}/test-plans/{plan.id}/cases/")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["case_id"] == str(c1.id)
    assert data[0]["case"]["title"] == "登录"
    assert data[0]["latest_execution"]["result"] == "pass"
    assert data[0]["latest_execution"]["execution_id"] is not None


# ---------- 覆盖度（P1） ----------

@pytest.mark.django_db
def test_coverage_by_module(tm_env, plan):
    """/coverage/ 按 module 聚合 total/executed/pass_rate。"""
    from plane.db.models import Module

    client, base = tm_env["client"], tm_env["base"]
    m1 = Module.objects.create(
        workspace=tm_env["workspace"], project=tm_env["project"], name="支付"
    )
    m2 = Module.objects.create(
        workspace=tm_env["workspace"], project=tm_env["project"], name="账户"
    )
    c1 = _make_case(tm_env, "支付用例", module=m1)
    c2 = _make_case(tm_env, "支付用例2", module=m1)
    c3 = _make_case(tm_env, "账户用例", module=m2)
    _assign(client, base, plan.id, [c1.id, c2.id, c3.id])
    _execute(client, base, plan.id, c1.id, result="pass")
    _execute(client, base, plan.id, c3.id, result="fail")

    resp = client.get(f"{base}/test-plans/{plan.id}/coverage/")
    assert resp.status_code == 200
    data = resp.json()
    by_name = {item["module_name"]: item for item in data}
    assert by_name["支付"]["total"] == 2
    assert by_name["支付"]["executed"] == 1
    assert by_name["支付"]["pass_rate"] == 100.0
    assert by_name["账户"]["total"] == 1
    assert by_name["账户"]["executed"] == 1
    assert by_name["账户"]["pass_rate"] == 0.0
