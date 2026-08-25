"""测试报告 v2.1 后端自测（命名快照 + 物理删除 + GUEST 权限）。

覆盖要点（架构文档 §2/§3，B-02/B-03）：
- POST test-reports/ 生成命名快照（默认名 / 显式名 / 仅 JSON / 含 PDF）；
- 手动生成不走 30 分钟去重窗口（每次新建一行）；
- DELETE test-reports/{pk}/ 物理删除（objects 与 all_objects 均不可见）；
- GUEST POST/DELETE 返回 403（防回归，确保 13/13 不回归）；
- 列表 / 详情含新字段（display_name/plan_name/remark/include_trend/generated_by_email）。
"""
import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from plane.app.permissions.project import ROLE
from plane.db.models import (
    Project,
    ProjectMember,
    User,
    Workspace,
    WorkspaceMember,
)
from plane.testmanagement.models import TestPlan, TestReport


@pytest.fixture
def tm_env(db):
    """测试环境：ADMIN 用户 + 工作区 + 项目 + 鉴权客户端。"""
    user = User.objects.create(
        username="tm2-admin", email="tm2-admin@local.dev", is_active=True
    )
    user.set_password("tm-pass")
    user.save()
    workspace = Workspace.objects.create(
        slug="tm2-ws", name="TM2 Workspace", owner=user
    )
    WorkspaceMember.objects.create(
        workspace=workspace, member=user, role=ROLE.ADMIN.value, is_active=True
    )
    project = Project.objects.create(
        identifier="TM2",
        workspace=workspace,
        name="TM2 Project",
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
def guest_env(tm_env):
    """GUEST 用户（仅可读，POST/DELETE 应 403）。"""
    guest = User.objects.create(
        username="tm2-guest", email="tm2-guest@local.dev", is_active=True
    )
    guest.set_password("tm-pass")
    guest.save()
    WorkspaceMember.objects.create(
        workspace=tm_env["workspace"], member=guest, role=ROLE.GUEST.value, is_active=True
    )
    ProjectMember.objects.create(
        project=tm_env["project"], member=guest, role=ROLE.GUEST.value, is_active=True
    )
    guest_client = APIClient()
    guest_client.force_authenticate(user=guest)
    return {"guest": guest, "guest_client": guest_client}


@pytest.fixture
def plan(tm_env):
    """一个测试计划。"""
    return TestPlan.objects.create(
        project=tm_env["project"], name="回归计划2", description="v2.1 自测"
    )


def _make_case(tm_env, title="登录流程测试", priority="P1", case_type="功能"):
    """快捷创建用例（同项目）。"""
    from plane.testmanagement.models import TestCase

    return TestCase.objects.create(
        project=tm_env["project"],
        title=title,
        priority=priority,
        case_type=case_type,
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


# ---------- 生成命名快照 ----------


@pytest.mark.django_db
def test_generate_named_snapshot_default_name(tm_env, plan):
    """POST 不传 name → 后端按默认名 ``{plan.name} {YYYY-MM-DD HH:mm} 报告`` 生成。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])

    resp = client.post(f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json")
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"]
    assert data["name"].startswith(plan.name)
    # 旧数据回退展示名（name 为空时）；此处 name 非空，display_name == name
    assert data["display_name"] == data["name"]
    assert data["plan"] == str(plan.id)
    assert data["plan_name"] == plan.name
    assert data["generated_by_email"] == tm_env["user"].email
    assert "distributions" in data
    # 仅手动生成一条（未执行，不触发自动快照）
    assert TestReport.objects.filter(plan=plan).count() == 1


@pytest.mark.django_db
def test_generate_named_snapshot_explicit_name(tm_env, plan):
    """POST 传 name → 使用传入值。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])

    resp = client.post(
        f"{base}/test-reports/",
        {"plan_id": str(plan.id), "name": "客户验收报告", "remark": "验收前全量回归"},
        format="json",
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"] == "客户验收报告"
    assert data["remark"] == "验收前全量回归"
    assert data["display_name"] == "客户验收报告"


@pytest.mark.django_db
def test_generate_named_snapshot_json_only(tm_env, plan):
    """include_pdf 缺省/False → 仅 JSON 快照，pdf_url 为空。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])

    resp = client.post(
        f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json"
    )
    assert resp.status_code == 201
    assert resp.json()["pdf_url"] == ""


@pytest.mark.django_db
def test_generate_named_snapshot_with_pdf(tm_env, plan):
    """include_pdf=true → 先落 JSON 再回填 pdf_url。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])

    resp = client.post(
        f"{base}/test-reports/",
        {"plan_id": str(plan.id), "include_pdf": True},
        format="json",
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["pdf_url"]
    # 仍然只有一条快照（build_pdf persist_snapshot=False）
    assert TestReport.objects.filter(plan=plan).count() == 1


@pytest.mark.django_db
def test_manual_generate_not_deduped(tm_env, plan):
    """手动生成不走去重窗口：连续两次生成产生两条新快照。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])

    r1 = client.post(f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json")
    assert r1.status_code == 201
    r2 = client.post(f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json")
    assert r2.status_code == 201
    assert r1.json()["id"] != r2.json()["id"]
    assert TestReport.objects.filter(plan=plan).count() == 2


@pytest.mark.django_db
def test_generate_rejects_unknown_plan(tm_env, plan):
    """plan 不存在或不属于当前项目 → 404。"""
    client, base = tm_env["client"], tm_env["base"]
    import uuid

    resp = client.post(
        f"{base}/test-reports/", {"plan_id": str(uuid.uuid4())}, format="json"
    )
    assert resp.status_code == 404


# ---------- 物理删除 ----------


@pytest.mark.django_db
def test_delete_report_physical(tm_env, plan):
    """DELETE test-reports/{pk}/ 物理删除（objects 与 all_objects 均不可见）。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])

    create = client.post(f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json")
    report_id = create.json()["id"]
    assert TestReport.objects.filter(id=report_id).exists()
    assert TestReport.all_objects.filter(id=report_id).exists()

    resp = client.delete(f"{base}/test-reports/{report_id}/")
    assert resp.status_code == 204
    assert not TestReport.objects.filter(id=report_id).exists()
    assert not TestReport.all_objects.filter(id=report_id).exists()


# ---------- GUEST 权限 ----------


@pytest.mark.django_db
def test_guest_cannot_post_report(tm_env, guest_env, plan):
    """GUEST POST 生成报告 → 403。"""
    client = guest_env["guest_client"]
    base = tm_env["base"]
    resp = client.post(f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json")
    assert resp.status_code == 403


@pytest.mark.django_db
def test_guest_cannot_delete_report(tm_env, guest_env, plan):
    """GUEST DELETE 报告 → 403（且快照不被删）。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])
    create = client.post(f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json")
    report_id = create.json()["id"]

    resp = guest_env["guest_client"].delete(f"{base}/test-reports/{report_id}/")
    assert resp.status_code == 403
    assert TestReport.objects.filter(id=report_id).exists()


@pytest.mark.django_db
def test_guest_can_read_report_list(tm_env, guest_env, plan):
    """GUEST GET 列表/详情可用（只读）。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])
    client.post(f"{base}/test-reports/", {"plan_id": str(plan.id)}, format="json")

    resp = guest_env["guest_client"].get(f"{base}/test-reports/?plan={plan.id}")
    assert resp.status_code == 200
    assert len(resp.json()) >= 1


# ---------- 列表/详情新字段 ----------


@pytest.mark.django_db
def test_report_list_includes_new_fields(tm_env, plan):
    """GET 列表含 display_name/plan_name/remark/include_trend/generated_by_email。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])
    client.post(
        f"{base}/test-reports/",
        {"plan_id": str(plan.id), "name": "列表字段报告", "remark": "备注内容"},
        format="json",
    )

    resp = client.get(f"{base}/test-reports/?plan={plan.id}")
    assert resp.status_code == 200
    data = resp.json()[0]
    for key in ("display_name", "plan_name", "remark", "include_trend", "generated_by_email"):
        assert key in data
    assert data["display_name"] == "列表字段报告"
    assert data["remark"] == "备注内容"


@pytest.mark.django_db
def test_report_detail_includes_new_fields(tm_env, plan):
    """GET 详情含新字段与趋势开关。"""
    client, base = tm_env["client"], tm_env["base"]
    _assign(client, base, plan.id, [_make_case(tm_env, "登录").id])
    create = client.post(
        f"{base}/test-reports/", {"plan_id": str(plan.id), "include_trend": True}, format="json"
    )
    report_id = create.json()["id"]

    resp = client.get(f"{base}/test-reports/{report_id}/")
    assert resp.status_code == 200
    data = resp.json()
    assert data["include_trend"] is True
    assert "display_name" in data
    assert "distributions" in data
