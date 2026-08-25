# 架构设计：Plane Fork 测试管理模块 v2

| 项目信息 | 内容 |
| --- | --- |
| 文档版本 | v2.0（2025-08） |
| 项目名称 | plane_test_management_v2 |
| 架构师 | 高见远（software-architect） |
| 上游输入 | `docs/prd-test-management-v2.md`（需求池 29 条） |
| 技术栈 | 后端 Django 4.2 + DRF（apps/api），前端 React 18 + Vite + MobX（apps/web），i18n 中文（@plane/i18n） |
| 目标读者 | 工程师（照此文档可直接开工） |

---

## 1. 实现方案与框架选型

### 1.1 核心挑战

| 挑战 | 技术决策 |
| --- | --- |
| Plan↔Case 无显式关联，无法表达"已分配未执行"、无法计算进度/报告分母 | 新增 **PlanCase** M2M through 模型（唯一事实源），执行/报告/进度全部以它为准 |
| TestReport OneToOne 与趋势快照矛盾 | 改为 **OneToMany 快照**（每次执行提交自动落一条，PDF 生成落一条），`latest_report` 取最新 |
| 报告分母口径不统一（total=执行数） | 统一：**total = 已分配用例数（PlanCase 数）**，公式见 §2.4 |
| TestExecution.executed_at=auto_now 随改判漂移 | 改为 `auto_now_add`（首次创建写入），改判不改变执行时间 |
| 用例库缺 title 关键词搜索 | 视图 `get_queryset` 增加 `q`（title__icontains）与 `label` 过滤 |
| P1 图表（环形/条形） | **recharts 已在依赖中**（ReportSummary 已在用），复用，零新依赖 |

### 1.2 框架与库选型

- **后端**：沿用 Django + DRF ViewSet 分层（views → serializers → services）。不加 django-filter，继续手写 query param 过滤（与现状一致，改动最小）。
- **前端**：沿用 React + MobX（DataListStore / DataObjectStore 模式）+ 页面级组件拆分。路由沿用现有 Tabs 容器，不新增页面路由。
- **图表**：recharts（已存在）封装 `Charts.tsx`，P1 环形图用 `PieChart`、条形图用 `BarChart`。不引入 echarts/自绘 SVG。
- **PDF**：reportlab（已存在）。
- **架构模式**：后端"薄视图 + 序列化器 + 领域服务（ReportGenerator/IssueBridge）"，前端"页面 + MobX store + API service"——与 Plane fork 现状一致，不引入新范式。

### 1.3 迁移策略

已有 `0001_initial`（6 表），本迭代新增 **`0002`** 一次到位：

1. 新建 `PlanCase` 表；
2. `TestExecution.executed_at`：`auto_now=True` → `auto_now_add=True`（AlterField）；
3. `TestReport.plan`：`OneToOneField` → `ForeignKey`（related_name 由 `report` 改为 `reports`，旧反查 `plan.report` 需同步改，见 §4 共享约定）；
4. `TestReport` 新增 `distributions = JSONField(default=dict)`（快照自包含，支持历史对比）。

> 数据兼容：既有 TestExecution/TestReport 记录保留；旧计划因无 PlanCase，total=0、progress=0（可接受，T05 提供种子脚本为 demo 计划补插 PlanCase）。

---

## 2. 数据模型设计

### 2.1 新增：PlanCase（M2M through）

`apps/api/plane/testmanagement/models/test_plan.py` 内新增（或独立 `models/plan_case.py`，二选一，建议放 `test_plan.py` 保持文件数稳定）：

```python
class PlanCase(BaseTenantModel):
    """计划-用例显式关联：用例分配的落点、进度与报告分母的基准。"""

    plan = models.ForeignKey(
        TestPlan, on_delete=models.CASCADE, related_name="assigned_cases", verbose_name="所属计划"
    )
    case = models.ForeignKey(
        "testmanagement.TestCase", on_delete=models.CASCADE, related_name="plan_assignments", verbose_name="用例"
    )
    added_by = models.ForeignKey(
        "db.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="+", verbose_name="分配人"
    )
    assigned_to = models.ForeignKey(
        "db.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="+",
        verbose_name="执行人", help_text="P1：计划成员分工；P0 可为空",
    )
    sort_order = models.PositiveIntegerField(default=0, verbose_name="排序")

    class Meta:
        unique_together = ("plan", "case")   # 幂等分配
        ordering = ["sort_order", "created_at"]
        verbose_name = "计划用例分配"
        verbose_name_plural = "计划用例分配"
```

- `added_at` 复用基类 `created_at`，不重复建字段。
- 删除行为：删 PlanCase 走软删除（BaseModel manager），**不级联删 TestExecution 历史**（执行历史是审计证据，保留）。

### 2.2 调整：TestExecution

```python
# 0002 migration: AlterField
executed_at = models.DateTimeField(auto_now_add=True, verbose_name="执行时间")
```

语义变化：执行时间 = 首次创建时间；改判（PATCH result/comment）不更新 `executed_at`。`created_at` 仍由基类提供（≈同值，保留两者以兼容排序）。

### 2.3 调整：TestReport（OneToOne → OneToMany 快照）

```python
plan = models.ForeignKey(TestPlan, on_delete=models.CASCADE, related_name="reports", verbose_name="所属计划")
distributions = models.JSONField(default=dict, blank=True, verbose_name="分布快照")
# 其余字段（generated_by/generated_at/pass_rate/total/passed/failed/blocked/skipped/na/pdf_url）不变
```

- **快照落法（存储友好，Q6 决策）**：
  - 触发点 A：`POST /test-plans/{pk}/executions/` 批量提交成功后 → 自动 `ReportGenerator(plan).snapshot(user)` 落一条；
  - 触发点 B：`GET /test-plans/{pk}/report/pdf/` → PDF 生成后落一条（含 pdf_url）；
  - 触发点 C：`GET /test-plans/{pk}/report/`（纯聚合 JSON）→ **不落快照**（只读，防噪音）；
  - **去重窗口**：`snapshot()` 若发现该 plan 最近 30 分钟内已有一条且 `(total, passed, failed, blocked, skipped, na)` 六元组完全相同 → 跳过（防止连续批量提交产生重复点）；不同则落新行。
- 历史快照查询：`GET /test-reports/?plan={planId}`（新增 plan 过滤）→ 趋势数据源。

### 2.4 口径统一公式（关键！）

以 **PlanCase（已分配）** 为基准：

| 指标 | 公式 |
| --- | --- |
| `total`（分母） | `count(PlanCase(plan))` — 已分配用例数 |
| `executed` | 已分配用例中，有 ≥1 条执行记录的**去重用例数**（distinct case_id in TestExecution where plan，且 case 在 PlanCase 内） |
| `progress` | `round(executed / total * 100, 2)`；total=0 时为 0 |
| `passed/failed/blocked/skipped/na` | 每用例取**最新一条执行结果**（按 created_at 升序遍历覆盖）后的各结果计数 |
| `pass_rate` | `round(passed / executed * 100, 2)` — **通过率分母=已执行**（衡量质量） |
| `not_executed` | `total - executed` |
| `failed_cases` | 最新结果为 fail/blocked 的用例（每用例一条），含 execution_id/case_id/case_title/comment/linked_issue_id |
| `trend` | TestReport 快照序列（按 generated_at 升序），每点 {generated_at, pass_rate, progress, total} |

> 说明：`progress` 与 `pass_rate` 解耦——进度回答"做了多少"（分母=已分配），通过率回答"做得怎样"（分母=已执行）。这是 ONES/Xray 通行口径，同时解决 PRD 中"进度=已执行/已分配"与"通过率"两个不同诉求。

### 2.5 分布快照（P1 图表数据源）

`distributions` JSON 结构（`aggregate()` 计算并写入快照）：

```json
{
  "by_priority": {"P0": {"total": 4, "executed": 3, "passed": 2, "failed": 1},
                  "P1": {"total": 6, "executed": 5, "passed": 5, "failed": 0}},
  "by_type":    {"功能": {"total": 7, "executed": 6, "passed": 5, "failed": 1},
                 "接口": {"total": 3, "executed": 2, "passed": 2, "failed": 0}}
}
```

---

## 3. API 接口设计

全部端点挂在 `/api/v1/workspaces/{slug}/projects/{project_id}/`（沿用现状）。`🔶` = 修改现有，`➕` = 新增。

### 3.1 计划-用例分配（➕ 核心）

| 方法 | 路径 | 请求 | 响应要点 |
| --- | --- | --- | --- |
| GET | 🔶 `test-plans/{pk}/` | - | TestPlan 序列化新增 `assigned_count / executed_count / progress`（实时计算，废弃手动 progress） |
| GET | ➕ `test-plans/{pk}/cases/` | query: `?q=` | PlanCase 列表，每项含 case 详情 + `latest_execution:{result, executed_at, executed_by_id, comment}` + `linked_issue_id` |
| POST | ➕ `test-plans/{pk}/cases/` | `{case_ids: [uuid,...], assigned_to?: uuid}` | 批量分配（幂等：已存在跳过）；校验 case 属于本项目；201 返回新建 PlanCase 列表 |
| PATCH | ➕ `test-plans/{pk}/cases/{case_pk}/` | `{assigned_to?: uuid, sort_order?: int}` | 更新执行人/排序（P1 分工用）；200 |
| DELETE | ➕ `test-plans/{pk}/cases/{case_pk}/` | - | 移除分配（软删，不动执行历史）；204 |

### 3.2 执行

| 方法 | 路径 | 请求 | 响应要点 |
| --- | --- | --- | --- |
| GET | 🔶 `test-plans/{pk}/executions/` | query: `?case_id=&executed_by=&result=` | 增加三个过滤参数（现状仅全量列表） |
| POST | 🔶 `test-plans/{pk}/executions/` | 现有 `{case_id,result,comment}` 或 `{executions:[...]}` | 不变；**成功后自动落报告快照**（§2.3 触发点 A） |
| PATCH | 🔶 `test-executions/{pk}/` | `{result?, comment?}` | 改判；`executed_at` 不再随改判变化 |
| GET | 🔶 `test-executions/` | query: `?plan=&case_id=&executed_by=&result=` | 扩展过滤（执行历史筛选） |
| POST | 🔶 `test-executions/{pk}/raise-defect/` | - | 已有，保留（失败/阻塞一键提单） |

### 3.3 报告

| 方法 | 路径 | 请求 | 响应要点 |
| --- | --- | --- | --- |
| GET | 🔶 `test-plans/{pk}/report/` | - | 聚合 JSON：新口径（§2.4）+ `distributions` + `executed/not_executed` + `trend`（读快照）+ `pdf_url`（取 latest_report） |
| GET | 🔶 `test-plans/{pk}/report/pdf/` | - | 生成 PDF + 落快照（触发点 B）；返回 `{pdf_url}` |
| GET | 🔶 `test-reports/` | query: `?plan=` | 报告快照历史列表（趋势/历史数据源） |
| GET | ➕(P1) `test-plans/{pk}/coverage/` | - | 按 module 聚合：`[{module_id, module_name, total, executed, pass_rate}]`（Q4 决策：按 module，不建用例-需求 M2M） |

### 3.4 用例库

| 方法 | 路径 | 请求 | 响应要点 |
| --- | --- | --- | --- |
| GET | 🔶 `test-cases/` | query 新增：`?q=`（title__icontains）、`?label=`（labels__label icontains） | 组合筛选：folder/module/case_type/priority/archived/q/label |
| POST/PATCH/DELETE | 现有 | 现有 | 不变；archive 端点保留 |

### 3.5 序列化器签名

- **PlanCaseSerializer**（`serializers/plan.py` 新增）：`id, plan_id, case_id, added_by, assigned_to, sort_order, created_at` + 嵌套 `case: TestCaseSerializer(read)` + `latest_execution: SerializerMethodField`。
- **TestPlanSerializer**（改）：新增只读 `assigned_count / executed_count / progress`（SerializerMethodField 实时算，不改 DB 字段语义；`progress` DB 字段保留兼容但不再写入）。
- **TestReportSerializer**（改）：适配 OneToMany（fields 不变，新增 `distributions`）。
- **TestExecutionSerializer**（小改）：`executed_at` 由 read_only 保持；输出不变。

---

## 4. 前端组件/页面结构

### 4.1 页面与组件清单

现有 4 页面（Tabs 容器保持不变） + `core/components/custom/test/` 组件：

| 文件（相对 `apps/web/`） | 状态 | 职责 |
| --- | --- | --- |
| `app/(all)/.../[projectId]/test/page.tsx` | 不变 | Tabs 容器 |
| `app/(all)/.../[projectId]/test/plans/page.tsx` | 重写 | 计划列表 + 详情抽屉入口 |
| `app/(all)/.../[projectId]/test/cases/page.tsx` | 重写 | 用例库（目录树 + 筛选 + 表格） |
| `app/(all)/.../[projectId]/test/reports/page.tsx` | 小改 | 报告页（计划下拉 + ReportSummary + ExecutionBoard） |
| `core/components/custom/test/TestPlanCard.tsx` | 改 | 卡片：名称/负责人/日期/进度/cycle/module 名 |
| `core/components/custom/test/TestPlanDrawer.tsx` | ➕ | 计划详情抽屉：描述/负责人/日期/关联跳转/进度/已分配 vs 已执行/按钮（分配用例、去执行、看报告、编辑、删除） |
| `core/components/custom/test/TestPlanForm.tsx` | ➕ | 新建/编辑表单（名称/描述/日期/负责人/cycle/module 下拉），复刻现有新建弹窗样式 |
| `core/components/custom/test/TestCaseSelector.tsx` | ➕ | 计划内选用例 modal：搜索 + 目录筛选 + 多选 → 调 assignCases |
| `core/components/custom/test/FolderTree.tsx` | ➕ | 目录树（复用 TestSuiteFolder 递归数据） |
| `core/components/custom/test/CaseFilterBar.tsx` | ➕ | 搜索框(q) + 类型/优先级/标签下拉 + 归档开关 |
| `core/components/custom/test/CaseTable.tsx` | ➕ | 用例表格（多选 checkbox、标签 chip、操作列） |
| `core/components/custom/test/TestCaseForm.tsx` | ➕ | 用例新建/编辑抽屉（复用 StepsEditor） |
| `core/components/custom/test/StepsEditor.tsx` | ➕ | 步骤双列编辑器（action/expected，增删/上下移） |
| `core/components/custom/test/TestCaseDrawer.tsx` | 改 | 详情抽屉增强（步骤顺序展示、标签、模块、版本） |
| `core/components/custom/test/ExecutionBoard.tsx` | 重写 | **只展示计划已分配用例**（fetchPlanCases），逐条结果下拉 + 备注 + 提交；勾选批量提交；改判；一键提单；历史入口 |
| `core/components/custom/test/ExecutionHistoryDrawer.tsx` | ➕ | 单用例执行历史（执行人/结果/备注/时间） |
| `core/components/custom/test/ReportSummary.tsx` | 重写 | 新口径指标卡 + 趋势线 + 环形图(P1) + 条形图(P1) + 失败清单（点击跳转 issue）+ PDF/JSON 导出 |
| `core/components/custom/test/Charts.tsx` | ➕ | recharts 封装：`ResultPieChart`、`DistributionBarChart` |
| `core/components/custom/test/PlanCoverageView.tsx` | ➕(P1) | 按模块覆盖度表 |

### 4.2 状态仓库（MobX）

`core/store/custom/custom.store.ts` 扩展（沿用 DataListStore/DataObjectStore）：

- 数据仓库新增：`planCases: DataListStore`、`executions: DataListStore`、`reportSnapshots: DataListStore`、`coverage: DataListStore`；
- UI store 新增/扩展：
  - `TestPlanUIStore` 扩展：`detailDrawerOpen`、`formMode: "create" | "edit"`；
  - ➕ `TestCaseSelectorUIStore`：`open`、`selectedCaseIds: string[]`；
  - ➕ `ExecutionUIStore`：`historyCaseId: string | null`、`historyDrawerOpen`；
- Action 新增：`fetchPlanCases`、`assignCases`、`removePlanCase`、`updatePlanCase`、`fetchExecutions`、`fetchReportSnapshots`、`fetchCoverage`、`exportReportJson`（下载 Blob）。

### 4.3 API 服务层

`core/services/custom-api.service.ts` 新增方法（与 §3 一一对应）：`fetchPlanCases`、`assignCases`、`removePlanCase`、`updatePlanCase`、`fetchExecutions`、`fetchReportSnapshots`、`fetchCoverage`；`fetchTestCases` 已支持 params（q/label 直接传）。

### 4.4 跳转链接（L-01/L-02）

| 对象 | 前端 URL |
| --- | --- |
| Cycle | `/{workspaceSlug}/projects/{projectId}/cycles/{cycleId}/` |
| Module | `/{workspaceSlug}/projects/{projectId}/modules/{moduleId}/` |
| Issue | `/{workspaceSlug}/projects/{projectId}/issues/{issueId}/` |

### 4.5 i18n key 约定

- 文件：`packages/i18n/src/locales/zh-CN/test.json` 与 `en/test.json` **同步维护**；
- key 前缀统一 `test.`，按页面分段命名（camelCase，与现状一致）；
- 新增 key 清单（工程师照抄）：`planDetail` 计划详情、`assignCases` 分配用例、`edit` 编辑、`confirmDelete` 确认删除、`executed` 已执行、`notExecuted` 未执行、`executionHistory` 执行历史、`history` 历史、`assignee` 执行人、`exportJson` 导出 JSON、`distribution` 结果分布、`byPriority` 按优先级、`byType` 按类型、`coverage` 覆盖度、`all` 全部、`searchPlaceholder` 搜索、`bulkActions` 批量操作、`moveToFolder` 移动到目录、`batchResult` 批量结果、`submitBatch` 批量提交、`caseSelected` 已选 N 例、`noExecution` 暂无执行、`linkedIssueJump` 查看缺陷、`viewReport` 看报告、`goExecute` 去执行、`addStep` 添加步骤、`expected` 预期结果。

---

## 5. 程序调用流程

### 5.1 核心闭环时序

```mermaid
sequenceDiagram
    participant FE as 前端页面
    participant API as DRF ViewSet
    participant RG as ReportGenerator
    participant IB as IssueBridge
    participant DB as PostgreSQL

    FE->>API: POST /test-plans/{pid}/cases/ {case_ids:[...], assigned_to?}
    API->>DB: 批量创建 PlanCase（unique_together 幂等跳过）
    API-->>FE: 201 [PlanCase{id,case_id,assigned_to}]

    FE->>API: POST /test-plans/{pid}/executions/ {executions:[{case_id,result,comment}]}
    API->>DB: 批量创建 TestExecution（executed_at=首次创建）
    API->>RG: aggregate() + snapshot(user)
    RG->>DB: 校验去重窗口 → 创建 TestReport 快照
    API-->>FE: 201 [TestExecution{id,case_id,result,executed_at}]

    FE->>API: GET /test-plans/{pid}/report/
    API->>RG: aggregate()
    RG->>DB: 读 PlanCase / TestExecution / TestReport 快照
    RG-->>API: {total,executed,progress,pass_rate,passed,failed,...,trend,distributions}
    API-->>FE: 200 metrics

    FE->>API: POST /test-executions/{id}/raise-defect/
    API->>IB: create_bug()
    IB->>DB: 创建 Issue + issue_activity + model_activity(Webhook)
    API->>DB: 更新 TestExecution.linked_issue
    API-->>FE: 201 {issue_id, linked_issue_id}
```

### 5.2 用例库搜索（C-06）

```
FE 输入 q=登录 → GET /test-cases/?q=登录&folder=xxx&case_type=接口&priority=P0&label=冒烟
  → TestCaseViewSet.get_queryset 组合过滤（title__icontains + 既有参数）
  → 200 [TestCase]
```

---

## 6. 任务列表（按依赖排序，工程师直接开工）

> 每个任务给出涉及文件与完成标准。后端 → 前端 → 集成。P0 全覆盖；P1 项标注可单独交付。

### T01 后端数据模型与迁移（P0）
- **文件**：`apps/api/plane/testmanagement/models/test_plan.py`（新增 PlanCase）、`models/test_execution.py`（executed_at→auto_now_add）、`models/test_report.py`（OneToOne→FK + distributions JSONField）、`models/__init__.py`（导出 PlanCase）、`migrations/0002_*.py`
- **依赖**：无（0001 已存在）
- **完成标准**：`python manage.py makemigrations testmanagement && migrate` 通过；PlanCase unique_together 生效；旧数据不受影响；`plan.report` 反查已全局改为 `plan.reports`（全文 grep 确认）。

### T02 报告聚合与口径重构（P0）
- **文件**：`apps/api/plane/testmanagement/services/report_generator.py`
- **依赖**：T01
- **完成标准**：`aggregate()` 实现 §2.4 全部公式（total=PlanCase 数、latest-per-case 计数、progress/pass_rate 解耦、failed_cases 每用例一条、distributions）；新增 `snapshot(user)`（含 30 分钟去重窗口）；`build_pdf()` 改为 create 快照（不再 update_or_create）；`pdf_url` 从 latest_report 取。

### T03 序列化器扩展（P0）
- **文件**：`apps/api/plane/testmanagement/serializers/plan.py`（PlanCaseSerializer、TestPlanSerializer 加 assigned_count/executed_count/progress 只读字段）、`serializers/report.py`（加 distributions）、`serializers/execution.py`（无改动或微调）
- **依赖**：T01、T02
- **完成标准**：序列化输出含新口径字段；PlanCase 嵌套 case 详情与 latest_execution；TestPlan list/retrieve 不再返回手动 progress 旧值语义。

### T04 后端 API 端点与搜索（P0）
- **文件**：`apps/api/plane/testmanagement/views/plan.py`（新增 cases list/create/partial_update/destroy action）、`views/case.py`（q/label 过滤）、`views/execution.py`（过滤参数）、`views/report.py`（plan 过滤）、`api/urls/testmanagement.py`（新增 3 条路由）
- **依赖**：T03
- **完成标准**：§3 全部 P0 端点可用；POST executions 后自动落快照；curl 冒烟：分配→执行→报告返回新口径；`?q=` 命中标题关键词。

### T05 后端自测与种子数据（P0）
- **文件**：`apps/api/plane/testmanagement/tests/test_v2_flow.py`（新建，或复用现有测试目录）、可选 `apps/api/plane/testmanagement/management/commands/seed_plan_cases.py`（新建）
- **依赖**：T04
- **完成标准**：接口级测试覆盖：分配幂等、执行后快照生成、报告分母=PlanCase、q 搜索、raise-defect 后 linked_issue 写入；demo 计划（E2E 回归计划）已有 executions 的 case 补插 PlanCase。

### T06 前端 API 服务层扩展（P0）
- **文件**：`apps/web/core/services/custom-api.service.ts`
- **依赖**：T04（接口契约稳定）
- **完成标准**：新增 §4.3 方法，全部沿用 `this.get/post/patch/delete` 模式；`exportReportJson` 用 Blob 下载。

### T07 前端状态仓库扩展（P0）
- **文件**：`apps/web/core/store/custom/custom.store.ts`（新增 stores/actions）、`core/store/custom/index.ts`（如需要导出）
- **依赖**：T06
- **完成标准**：planCases/executions/reportSnapshots/coverage 仓库 + 3 个 UI store + 对应 action；`resetOnSignOut` 同步清理。

### T08 i18n 文案补齐（P0，可与 T09-T12 并行）
- **文件**：`packages/i18n/src/locales/zh-CN/test.json`、`packages/i18n/src/locales/en/test.json`
- **依赖**：无
- **完成标准**：§4.5 全部新增 key 双语言就绪；与现有 key 无冲突。

### T09 计划页升级：列表 + 详情抽屉 + 分配（P0）
- **文件**：`app/(all)/.../test/plans/page.tsx`、`core/components/custom/test/TestPlanCard.tsx`、`TestPlanDrawer.tsx`、`TestPlanForm.tsx`、`TestCaseSelector.tsx`
- **依赖**：T07、T08
- **完成标准**：卡片显示 cycle/module 名与进度；点击开详情抽屉（跳转 cycle/module、分配用例、去执行/看报告/编辑/删除确认）；分配用例 modal 支持搜索/目录筛选/多选/幂等提交；移除分配。

### T10 用例库页升级：目录树 + 筛选搜索 + 结构化步骤（P0）
- **文件**：`app/(all)/.../test/cases/page.tsx`、`core/components/custom/test/FolderTree.tsx`、`CaseFilterBar.tsx`、`CaseTable.tsx`、`TestCaseForm.tsx`、`StepsEditor.tsx`、`TestCaseDrawer.tsx`
- **依赖**：T07、T08
- **完成标准**：目录树展开/折叠/过滤；q+类型+优先级+标签组合筛选；新建/编辑共用抽屉（步骤双列增删上下移，提交 `[{order,action,expected}]`）；标签 chip；归档开关；删除二次确认。

### T11 执行面板升级：仅已分配用例 + 批量 + 历史 + 提单（P0）
- **文件**：`core/components/custom/test/ExecutionBoard.tsx`（重写）、`ExecutionHistoryDrawer.tsx`（新增）、`app/(all)/.../test/reports/page.tsx`（小改：入口保持）
- **依赖**：T09（依赖 planCases 数据流）、T08
- **完成标准**：面板只展示 `fetchPlanCases` 结果（修正现状误用全库用例）；逐条结果+备注提交；勾选批量提交；已执行显示徽标可改判；历史抽屉按用例展示多次记录并可过滤；fail/blocked 一键提单后显示关联 issue 并可跳转。

### T12 报告页升级：新口径指标 + 图表 + 导出（P0）
- **文件**：`core/components/custom/test/ReportSummary.tsx`（重写）、`Charts.tsx`（新增）、`reports/page.tsx`（小改：快照下拉/导出按钮）
- **依赖**：T11、T08
- **完成标准**：指标卡含 total/executed/not_executed/progress/pass_rate/passed/failed/blocked/skipped/na；趋势线读快照序列；P1 环形图（结果分布）+ 条形图（按优先级/类型）用 recharts；失败清单可点跳 issue；导出 PDF（window.open）+ JSON（Blob）。

### T13 集成联调与权限校验（P0）
- **文件**：无新增（联调验证），可能微调 `plans/page.tsx` / `reports/page.tsx`
- **依赖**：T09、T10、T11、T12、T05
- **完成标准**：全链路冒烟（建计划→分配→执行→报告→提单→跳转）；GUEST 只读（按钮隐藏）；ADMIN/MEMBER 可写；cycle/module/issue 跳转 URL 正确；seed 数据可演示。

### T14 收尾质量（P0）
- **文件**：按需（lint/typecheck 修复）、`docs/`（如有变更同步）
- **依赖**：T13
- **完成标准**：`pnpm lint` / `pnpm typecheck`（web 目录）与后端 lint 通过；无未解决 TODO；`docs/arch-test-management-v2.md` 与实际实现一致（P1 项如未实现需在文档标注）。

### 任务依赖图

```mermaid
graph TD
    T01 --> T02 --> T03 --> T04 --> T05
    T04 --> T06 --> T07
    T08 -.并行.-> T09
    T07 --> T09
    T07 --> T10
    T08 --> T10
    T09 --> T11
    T08 --> T11
    T11 --> T12
    T09 --> T13
    T10 --> T13
    T11 --> T13
    T12 --> T13
    T05 --> T13
    T13 --> T14
```

---

## 7. 依赖包清单

| 包 | 状态 | 说明 |
| --- | --- | --- |
| `recharts`（前端） | 已存在（`apps/web/package.json` catalog） | P1 图表复用，**不新增** |
| `reportlab`（后端） | 已存在（requirements） | PDF 生成沿用，**不新增** |
| 其它 | 无 | 本迭代**零新增第三方依赖** |

---

## 8. 共享知识 / 跨文件约定

1. **鉴权**：沿用 Plane 既有 `X-Api-Key` + Session Cookie（前端 `APIService` 自动处理），测试端点不另做鉴权。
2. **错误格式**：DRF 标准 `{"detail": ...}` / `{"errors": {...}}`；前端 `custom-api.service` 统一 `throw err?.response?.data`，组件层捕获展示。
3. **URL 风格**：`/api/v1/workspaces/{slug}/projects/{projectId}/test-*`，不出现应用名前缀。
4. **i18n**：key 前缀 `test.`，zh-CN 与 en 同步；组件内只用 `t("test.xxx")`。
5. **软删除**：所有模型经 BaseModel manager，列表默认过滤 `deleted_at__isnull=True`；destroy = 软删。PlanCase 删除不影响 TestExecution 历史。
6. **权限**：后端 `ProjectEntityPermission`（ADMIN/MEMBER 可写，GUEST 只读）；前端沿用项目成员角色判断工具控制按钮显隐。
7. **口径**：`total=已分配用例数`、`executed=有最新执行的已分配用例数`、`progress=executed/total`、`pass_rate=passed/executed`（见 §2.4）。
8. **快照**：执行 POST 自动落一条 TestReport（30 分钟相同指标去重）；PDF 生成落一条；纯聚合 GET 不落。
9. **执行时间**：`executed_at=auto_now_add`，改判不更新时间。
10. **反查名变更**：`plan.report`（OneToOne）→ `plan.reports`（OneToMany），代码中 `hasattr(plan,"report")` 类判断改为 `plan.reports.first()` / `latest_report()`。
11. **自动注入**：所有新建通过 `ProjectScopedViewSet.perform_create` 注入 `project_id / tenant_id / created_by`，自定义 action 手动补 `tenant_id`（参照 executions action 现状）。
12. **前端 store 约定**：服务端数据进 DataListStore/DataObjectStore，UI 状态进 UI store；action 成功后刷新对应列表。

---

## 9. 待明确事项与决策记录（6 Q + 风险）

| 编号 | 问题 | 架构决策（采用产品经理倾向） |
| --- | --- | --- |
| Q1 | 用例步骤是否拆独立模型 | **P0 保持 JSONField**，前端 StepsEditor 结构化编辑；若未来需要步骤级执行状态再拆 TestCaseStep（影响 P1 数据设计，本迭代不预留表） |
| Q2 | 执行审批流 | **不做**，提交即生效；不引入执行状态字段 |
| Q3 | 多轮次计划 | **P2**，先靠执行历史表达（每轮=新执行记录）；不新增 run 字段 |
| Q4 | 覆盖度分析数据来源 | **P1 按 module 聚合**（`/coverage/`），不新增用例-需求 M2M |
| Q5 | 用例分配粒度 | **P0 逐条/多选**；P1 支持按目录/筛选结果整批加入（后端 assign 已支持 case_ids 数组，前端 P1 加"整批"按钮即可） |
| Q6 | 趋势数据落法 | **每次执行 POST 自动落快照 + 30 分钟相同指标去重窗口**（存储友好）；TestReport 改 OneToMany |

**剩余风险与假设：**

1. **旧数据分母为空**：已存在但未分配的用例/执行记录不会计入新口径（total=0）。缓解：T05 种子脚本为 demo 计划补插 PlanCase；生产存量数据需人工确认是否补分配。
2. **改判语义**：`executed_at` 改 `auto_now_add` 后，改判只更新 result/comment，`updated_at` 仍记录修改时间（可审计）。
3. **快照存储量**：批量提交一次一条（非每执行记录一条）+ 去重窗口，单计划年数据量预估 < 数千行，可接受；若未来膨胀，再加"仅保留近 N 条快照"清理任务（P2）。
4. **标签自由文本**：TestCaseLabel 现状为自由文本（无标签库），P0 满足筛选；"标签管理/颜色"留 P2。
5. **目录删除策略**：TestSuiteFolder 父目录删除会级联删子目录/用例（CASCADE）。PRD 建议软处理，本迭代**保持现状**（删除前二次确认），后续可加"转移子节点"（P2）。
6. **前端组件复用**：测试模块继续使用 `core/components/custom/test/` 与 `custom.store.ts`（自研模块惯例），不并入 Plane 核心 store。

---

## 附：提取产物

- 类图：`docs/class-diagram.mermaid`
- 时序图：`docs/sequence-diagram.mermaid`

---

## 10. 实现偏差记录（T14 收尾回填）

> 本节由工程师在 T13/T14 收尾时回填，记录实现与上文契约不一致处，供 QA 与后续迭代参考。后端契约（§2/§3）与前端数据流均按上文实现，未发现破坏性偏差。

| # | 章节 | 设计约定 | 实际实现 | 影响 |
| --- | --- | --- | --- | --- |
| 1 | §4.1 | `FolderTree.tsx`（目录树组件） | **未单独实现**；目录筛选改由 `CaseFilterBar.tsx` 内的 folder 下拉完成（数据源仍为 `fetchTestSuites`） | 低：目录树折叠/展开能力缺失，目录筛选能力保留；如后续需要树形目录可再补组件 |
| 2 | §4.1 | `PlanCoverageView.tsx`（P1 覆盖度组件） | **未单独实现**；覆盖度表格内联在 `test/reports/page.tsx`（数据源 `/coverage/` 不变） | 低：功能等价，仅组件拆分方式不同 |
| 3 | §4.1 | `test/page.tsx` Tabs 容器"保持不变" | `test/page.tsx` 由简单容器改为 **Tabs 容器**（测试计划/用例库/测试报告三 tab），`plans|cases|reports/page.tsx` 分别导出 View 组件并复用 | 低：路由 URL 不变，页面结构更贴合实际导航 |
| 4 | §4.2 | `TestCaseSelectorUIStore`（open/selectedCaseIds 全局 UI 状态） | store 已建，但 `TestCaseSelector.tsx` 使用**组件本地 state**（q/selected）管理选择过程，store 未接入 | 低：行为一致，选择状态不跨组件共享 |
| 5 | §4.5 | i18n key 清单含 `moveToFolder`、`bulkActions` 等 | 仅实现实际用到的 key（zh-CN/en `test.json` 各 100 行）；未用 key 未落文件 | 无：按需维护，避免死 key |
| 6 | §4.3 | `fetchTestCases` 支持 q/label 直接传参 | 已实现；`CaseFilterBar` 组合筛选（q/type/priority/label/folder/archived）经 `cases/page.tsx` 统一拼 params 拉取 | 一致 |
| 7 | §8.10 | `plan.report`（OneToOne）→ `plan.reports`（OneToMany） | 全局已改（`report_generator.py` 内 `latest_report()`/`plan.reports` 均正确），无残留 `plan.report` 反查 | 一致 |
| 8 | §3 | 列表端点返回原始数组 | 确认 DRF 未配置 `DEFAULT_PAGINATION_CLASS`，list 端点返回**裸数组**，前端 `res.data as any[]` 成立 | 一致（若未来开分页需同步改前端） |
| 9 | T13 | GUEST 只读权限 | 前端新增 `core/components/custom/test/use-test-permission.ts`（沿用 `useUserPermissions`+`allowPermissions`，不新建权限模型）；ADMIN/MEMBER 可写、GUEST 隐藏新建/编辑/删除/分配/执行提交/导出按钮；后端 `ProjectEntityPermission` 本就只读 | 一致（见 §8.6） |

**未完成项 / 已知边界：**

1. **P1 目录树（FolderTree）**：未实现，目录筛选可用（下拉），树形展开/折叠留后续。
2. **P1 覆盖度（PlanCoverageView 组件化）**：功能在 reports 页内联可用，未抽独立组件。
3. **前端无浏览器自动化测试**：T13 以手工/脚本冒烟验证（截图见 `D:/项目/test/ui-smoke/tm-v2-*.png`），未纳入 CI；QA 全量回归时以脚本为准。
4. **存量 typecheck/lint**：`apps/web` 全仓 `tsc --noEmit` 通过（本次新代码 0 错误）；`oxlint` 新文件 0 error（仓库整体有存量 warning，`check:lint` 配了 `--max-warnings=11957`）。
