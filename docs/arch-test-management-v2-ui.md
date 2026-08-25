# 架构设计：Plane Fork 测试管理模块 v2.1 UI 增量（入口可见性 + 报告中心）

| 项目信息 | 内容 |
| --- | --- |
| 文档版本 | v2.1（2025-08）—— 增量架构设计（在 v2 已验证闭环之上叠加 P0 功能） |
| 项目名称 | plane_test_management_v2_ui |
| 架构师 | 高见远（software-architect） |
| 上游输入 | `docs/prd-test-management-v2-ui.md`（v2.1 需求文档，**客户已确认**）、`docs/arch-test-management-v2.md`（v2 架构 + §10 偏差记录） |
| 技术栈 | 后端 Django 4.2 + DRF（apps/api，容器 `plane-fork-dev-api-1`）；前端 React 18 + Vite + MobX（apps/web）；i18n 中文（@plane/i18n） |
| 目标读者 | 工程师（照此文档可直接开工） |
| 设计原则 | **增量优先、最小改动**：每个改动标注 已有/改造/新增；不推翻 v2 已验证的计划/用例/执行/报告闭环（后端 17 pytest、前端 23 断言、GUEST 13/13 权限） |

---

## 0. 客户已确认的关键决策（硬约束，直接采用）

| # | 决策 | 对本设计的影响 |
| --- | --- | --- |
| 1 | 报告模式 = **独立命名 + 报告列表**（对齐 ONES/Jira 报告中心） | 后端加 `name` 字段；前端报告页置顶"报告列表区" |
| 2 | **GUEST** 可见只读报告列表 + 可下载**已生成** PDF；隐藏生成/删除入口 | 列表/详情/PDF 读接口 GUEST 可用；POST/DELETE 由 `ProjectEntityPermission` 兜底 |
| 3 | 报告删除 = **物理删除**，ADMIN/MEMBER 均可 | `instance.delete(soft=False)`；不加软删/审计扩展 |
| 4 | PDF 策略：已有 `pdf_url` 直接打开、**不重复落快照**；允许仅生成 JSON 快照（不含 PDF） | 生成端点支持 `include_pdf` 选项；前端"无 pdf_url → 禁用下载 + tooltip"（见 §5.4 决策） |
| 5 | 移动端：主按钮保留图标按钮（不做特殊断点） | 页头主按钮 = Plus 图标 + 文案（窄屏 `hidden sm:inline`） |
| 6 | 定时生成报告 = P1（本次不做） | 向导不含定时配置；不引入定时任务 |

---

## 1. 实现方案与框架选型

### 1.1 核心挑战与对策

| 挑战 | 技术决策 |
| --- | --- |
| TestReport 无 `name`，无法"命名报告 + 历史列表" | 模型加 `name`（+ `remark`/`include_trend`），migration **0003**；序列化器输出 `display_name` 兼容旧数据 |
| 手动"生成命名快照"与现有"执行后自动落快照"（触发点 A/B）并存，且**不受 30 分钟去重窗口影响** | `ReportGenerator` 新增 `generate_named_snapshot()`：用户显式生成必须**新建行**（不走去重）；自动快照逻辑（`snapshot()`）保留不变 |
| "是否生成 PDF"选项：PDF 生成会落快照（触发点 B），手动生成时不应产生两条 | `build_pdf()` 增加 `persist_snapshot` 参数；手动流程 = 先落 JSON 快照 → 再生成 PDF 回填 `pdf_url`（**PDF 失败不阻断快照**） |
| 报告删除 = 物理删除，与 Plane 软删除基类冲突 | `TestReportViewSet.perform_destroy` 调 `instance.delete(soft=False)`；不触发 `soft_delete_related_objects` 异步任务 |
| 前端报告页"无新建按钮 + 无历史列表" | 重构 `reports/page.tsx`：新增报告列表区（置顶）+ 生成向导 + 快照详情；复用 `ReportSummary`/`Charts`/`ExecutionBoard` |
| 三页主按钮不醒目/被 GUEST 权限隐藏 | 新增共享 `TestPageHeader`（标题 + 主按钮，图标 + primary 主色 + 常驻）；GUEST 隐藏写按钮 + 空态只读引导 |
| 报告列表迷你趋势/快照详情趋势 | 前端从已拉取的 `reportSnapshots` 全量列表**客户端聚合**（按 plan 分组取最近 N 条 pass_rate），零新增接口 |

### 1.2 框架与库选型

- **后端**：沿用 DRF ViewSet 分层（views → serializers → services），**零新依赖**（reportlab 已有）。不加 django-filter。
- **前端**：沿用 React + MobX + 页面级组件 + `core/components/custom/test/` 惯例；图表复用 **recharts**（已有，ReportSummary 在用）。
- **架构模式**：与 v2 完全一致（薄视图 + 序列化器 + 领域服务 / 页面 + MobX store + API service），不引入新范式。
- **迁移策略**：`0003` 一次到位（`name` + `remark` + `include_trend`），全部可空/带默认，**旧数据兼容**（旧快照 `name=""` → 前端/序列化器回退展示名）。

---

## 2. 数据模型设计（B-01）

### 2.1 TestReport 新增字段（migration 0003）

`apps/api/plane/testmanagement/models/test_report.py`：

```python
name = models.CharField(max_length=255, blank=True, default="", verbose_name="报告名称")
remark = models.TextField(blank=True, default="", verbose_name="备注")
include_trend = models.BooleanField(default=True, verbose_name="包含趋势折线")
```

- `name`：可空 + 默认 `""`。**name 生成规则（唯一事实源）**：`f"{plan.name} {YYYY-MM-DD HH:mm} 报告"`（`YYYY-MM-DD HH:mm` 取快照生成时刻，本地时区）。
  - 手动生成（POST test-reports/）：body 传 name 则用传入值，缺省用默认规则；
  - 自动落快照（触发点 A/B）：在 `snapshot()` 创建时写默认名；**去重更新路径不改 name**（保留首条快照名）；
  - 旧数据（name=""）：序列化器 `display_name` 回退 `f"{plan.name} {generated_at:%Y-%m-%d %H:%M}"`。
- `remark`：PRD 向导 Step3"备注（可选）"落点；列表不展示、详情展示。
- `include_trend`：向导 Step2"是否包含趋势折线"落点，快照自描述；P0 仅用于前端详情渲染开关（PDF 内嵌趋势图为 P1）。

### 2.2 migration 0003 内容（示意）

`apps/api/plane/testmanagement/migrations/0003_testreport_name_remark_include_trend.py`

```python
operations = [
    migrations.AddField(
        model_name='testreport',
        name='name',
        field=models.CharField(blank=True, default='', max_length=255, verbose_name='报告名称'),
    ),
    migrations.AddField(
        model_name='testreport',
        name='remark',
        field=models.TextField(blank=True, default='', verbose_name='备注'),
    ),
    migrations.AddField(
        model_name='testreport',
        name='include_trend',
        field=models.BooleanField(default=True, verbose_name='包含趋势折线'),
    ),
]
```

### 2.3 TestReportSerializer 调整（改造）

`apps/api/plane/testmanagement/serializers/report.py`：

```python
class TestReportSerializer(serializers.ModelSerializer):
    name = serializers.CharField(required=False, allow_blank=True, max_length=255)
    remark = serializers.CharField(required=False, allow_blank=True)
    include_trend = serializers.BooleanField(required=False, default=True)
    display_name = serializers.SerializerMethodField()
    plan_name = serializers.CharField(source="plan.name", read_only=True, default="")
    generated_by_email = serializers.CharField(source="generated_by.email", read_only=True, default="")

    class Meta:
        # 注意：DRF 不允许 "__all__" 与附加字段混用 →
        # fields = [f.name for f in TestReport._meta.fields] + ["display_name", "plan_name", "generated_by_email"]
        read_only_fields = (
            "id", "tenant_id", "generated_at", "generated_by",
            "distributions", "display_name", "plan_name", "generated_by_email",
        )

    def get_display_name(self, obj):
        if obj.name:
            return obj.name
        if obj.generated_at:
            return f"{obj.plan.name} {obj.generated_at:%Y-%m-%d %H:%M}"
        return f"{obj.plan.name} 报告"
```

> 说明：`fields` 由 `"__all__"` 改为显式字段列表（模型全部字段 + 3 个附加只读字段）。`display_name` 供前端列表/详情直接展示（旧数据兼容）；`plan_name`/`generated_by_email` 供列表列展示，避免前端二次映射。

### 2.4 ReportGenerator 扩展（改造）

`apps/api/plane/testmanagement/services/report_generator.py`：

```python
def snapshot(self, user=None, pdf_url: str = "", name: str = "") -> TestReport:
    """（改造）落一条报告快照；name 缺省时使用默认名。

    - 触发点 A（执行提交后）/ 触发点 B（PDF 生成后）行为不变；
    - 去重窗口逻辑不变：相同指标更新而非新增；去重更新路径不改 name
      （若旧数据 name 为空则回填默认名）。
    """
    # 创建分支：name=name or f"{self.plan.name} {timezone.now():%Y-%m-%d %H:%M} 报告"
    # 去重更新分支：if not latest.name: latest.name = 默认名(用 latest.generated_at)

def generate_named_snapshot(self, user=None, name="", remark="", include_trend=True, include_pdf=False) -> TestReport:
    """（新增）手动生成命名快照（POST /test-reports/）。

    - 不走 30 分钟去重窗口：用户显式生成报告，必须产生一条新快照；
    - include_pdf=True：先落 JSON 快照，再 build_pdf(persist_snapshot=False) 回填 pdf_url；
      PDF 失败仅记 warning，JSON 快照保留（决策 4：允许仅 JSON 快照）；
    - 返回新建快照。
    """
    metrics = self.aggregate()
    report = TestReport.objects.create(
        plan=self.plan, generated_by=user,
        name=name or f"{self.plan.name} {timezone.now():%Y-%m-%d %H:%M} 报告",
        remark=remark, include_trend=include_trend,
        pass_rate=metrics["pass_rate"], total=metrics["total"],
        passed=metrics["passed"], failed=metrics["failed"],
        blocked=metrics["blocked"], skipped=metrics["skipped"], na=metrics["na"],
        distributions=metrics["distributions"],
    )
    if include_pdf:
        try:
            url = self.build_pdf(user=user, persist_snapshot=False)
            report.pdf_url = url
            report.save(update_fields=["pdf_url", "updated_at"])
        except Exception:
            logger.warning("生成报告时 PDF 失败，JSON 快照保留", exc_info=True)
    return report

def build_pdf(self, user=None, persist_snapshot: bool = True) -> str:
    """（改造）生成 PDF；persist_snapshot=True 时落快照（触发点 B，行为不变）；
    False 时不落快照（供 generate_named_snapshot 手动流程复用）。
    """
    # ... 现有 PDF 组装逻辑不变 ...
    if persist_snapshot:
        self.snapshot(user=user, pdf_url=url)
    return url
```

---

## 3. API 接口清单（B-02 / B-03）

全部挂在 `/api/v1/workspaces/{slug}/projects/{project_id}/`（沿用现状）。`🔶` = 修改现有，`➕` = 新增，`✅` = 不变。

| 方法 | 路径 | 请求 | 响应要点 | 权限 |
| --- | --- | --- | --- | --- |
| GET | ✅ `test-plans/{pk}/report/` | - | 不变（纯聚合 JSON，不落快照） | GUEST 可读 |
| GET | ✅ `test-plans/{pk}/report/pdf/` | - | 不变（触发点 B，生成 PDF + 落快照） | GUEST 可读 |
| POST | ✅ `test-plans/{pk}/executions/` | 不变 | 不变（触发点 A，自动落快照，name 用默认名） | ADMIN/MEMBER |
| GET | 🔶 `test-reports/` | query: `?plan=` | 不变（列表响应新增 name/display_name/plan_name/remark/include_trend/generated_by_email） | GUEST 可读 |
| GET | 🔶 `test-reports/{pk}/` | - | 同上，单条快照详情 | GUEST 可读 |
| POST | ➕ `test-reports/` | `{plan_id, name?, remark?, include_trend?, include_pdf?}` | **201** 新快照（TestReportSerializer 完整对象） | ADMIN/MEMBER（GUEST 403） |
| DELETE | ➕ `test-reports/{pk}/` | - | **204** 物理删除 | ADMIN/MEMBER（GUEST 403） |

### 3.1 POST `test-reports/` 详细设计

**请求示例：**

```json
{
  "plan_id": "7f3b2c1e-...",
  "name": "S3回归 2025-08-15 10:00 报告",
  "remark": "客户验收前全量回归",
  "include_trend": true,
  "include_pdf": true
}
```

- `plan_id`：必填，UUID；视图校验 `TestPlan.objects.filter(project_id=project_id, pk=plan_id)` 存在，否则 404 `{"detail": "计划不存在或不属于当前项目"}`。
- `name`：可选，缺省后端按默认规则生成。
- `include_pdf`：可选，默认 `false`（允许仅 JSON 快照，决策 4）。

**响应 201（TestReportSerializer 对象，节选）：**

```json
{
  "id": "a1b2c3d4-...",
  "plan": "7f3b2c1e-...",
  "plan_name": "S3 回归",
  "name": "S3回归 2025-08-15 10:00 报告",
  "display_name": "S3回归 2025-08-15 10:00 报告",
  "remark": "客户验收前全量回归",
  "include_trend": true,
  "generated_by": "9e8f...",
  "generated_by_email": "zhangsan@example.com",
  "generated_at": "2025-08-15T10:00:00+08:00",
  "pass_rate": 85.0,
  "total": 10,
  "passed": 7,
  "failed": 1,
  "blocked": 0,
  "skipped": 1,
  "na": 1,
  "pdf_url": "/storage/test-reports/7f3b2c1e-....pdf",
  "distributions": { "by_priority": {...}, "by_type": {...} }
}
```

**与现有快照逻辑的关系：**

| 落点 | 触发方式 | 是否走去重窗口 | name |
| --- | --- | --- | --- |
| 触发点 A | POST executions 批量提交 | 是（30 分钟六元组去重） | 默认名 |
| 触发点 B | GET report/pdf/ | 是 | 默认名 |
| ➕ 手动生成 | POST test-reports/ | **否（每次新建）** | body name 或默认名 |
| 触发点 C | GET report/ 纯聚合 | 不落 | - |

**视图实现要点**（`views/report.py`，改造）：

```python
class TestReportViewSet(ProjectScopedViewSet):
    model = TestReport
    serializer_class = TestReportSerializer

    def create(self, request, slug=None, project_id=None, pk=None):
        plan = TestPlan.objects.filter(project_id=project_id, pk=request.data.get("plan_id")).first()
        if plan is None:
            return Response({"detail": "计划不存在或不属于当前项目"}, status=status.HTTP_404_NOT_FOUND)
        report = ReportGenerator(plan).generate_named_snapshot(
            user=request.user,
            name=request.data.get("name", ""),
            remark=request.data.get("remark", ""),
            include_trend=bool(request.data.get("include_trend", True)),
            include_pdf=bool(request.data.get("include_pdf", False)),
        )
        return Response(TestReportSerializer(report).data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        # 物理删除（客户确认决策 3）：不触发软删异步任务
        instance.delete(soft=False)
```

### 3.2 路由变更（`api/urls/testmanagement.py`，改造）

```python
path(".../test-reports/", TestReportViewSet.as_view({"get": "list", "post": "create"}), name="test-reports"),
path(".../test-reports/<uuid:pk>/", TestReportViewSet.as_view({"get": "retrieve", "delete": "destroy"}), name="test-reports"),
```

---

## 4. 前端结构与组件设计（U-01 ~ U-08）

### 4.1 报告页组件树（`reports/page.tsx` 重构）

```
TestReportsView (reports/page.tsx 改造)
├─ TestPageHeader (🆕 共享页头：标题 + 主按钮「+ 生成报告」；GUEST 隐藏；无计划时禁用+tooltip)
├─ ReportListSection (🆕 报告列表区，置顶)
│   ├─ 计划筛选下拉（全部计划 / 指定计划）
│   ├─ 表格：display_name | plan_name | generated_at | generated_by_email | pass_rate + 迷你趋势 | 操作(打开/PDF/删除)
│   ├─ MiniTrendSparkline (🆕 客户端聚合迷你趋势)
│   └─ 空态（无报告 → 文案引导 + [生成报告]）
├─ 计划下拉 + ReportSummary (✅ 保留 聚合摘要区，仅页头微调)
├─ ExecutionBoard (✅ 保留 执行面板)
├─ 覆盖度表 (✅ 保留 内联，P1)
└─ 弹层：
    ├─ ReportGenerateWizard (🆕 三步 Modal：选计划 → 口径 → 命名生成)
    └─ ReportSnapshotDetail (🆕 快照详情，复用 Charts / 指标卡视觉；标注快照时间/生成人)
```

### 4.2 新增/改造/复用组件清单

| 文件（相对 `apps/web/`） | 状态 | 职责 |
| --- | --- | --- |
| `app/(all)/.../test/reports/page.tsx` | 改造 | 报告页重构：页头 + 列表区 + 保留摘要/执行/覆盖度 + 向导/详情弹层状态 |
| `app/(all)/.../test/plans/page.tsx` | 改造 | 主按钮升级 + 视图切换/搜索/状态筛选 + 空态（U-01/U-07/U-08） |
| `app/(all)/.../test/cases/page.tsx` | 改造 | 主按钮升级 + 空态（U-01/U-07） |
| `core/components/custom/test/TestPageHeader.tsx` | 🆕 | 共享页头：`{title, extra?, action?}`；action 为主按钮（Plus 图标 + primary 主色 + 常驻；GUEST 隐藏由调用方控制） |
| `core/components/custom/test/ReportListSection.tsx` | 🆕 | 报告列表区：筛选 + 表格 + 空态；props: `{workspaceSlug, projectId, canWrite}` |
| `core/components/custom/test/MiniTrendSparkline.tsx` | 🆕 | recharts 迷你折线；props: `{points: Array<{pass_rate}>}`（高 24px，无坐标轴） |
| `core/components/custom/test/ReportGenerateWizard.tsx` | 🆕 | 三步生成向导；props: `{open, workspaceSlug, projectId, plans, defaultPlanId, onClose, onGenerated}` |
| `core/components/custom/test/ReportSnapshotDetail.tsx` | 🆕 | 快照详情（数据源 = 快照对象，非实时聚合）；props: `{snapshot, workspaceSlug, projectId, snapshots}`（snapshots 用于详情趋势线） |
| `core/components/custom/test/ReportSummary.tsx` | ✅ 复用 | 实时聚合摘要（当前计划），不改造（快照详情用新组件渲染，避免动已验证逻辑） |
| `core/components/custom/test/Charts.tsx` | ✅ 复用 | `ResultPieChart` / `DistributionBarChart` / `distributionToRows` 供快照详情复用 |
| `core/components/custom/test/use-test-permission.ts` | ✅ 复用 | `useTestWritePermission` 判断写权限；禁用+tooltip 由组件内联实现 |
| `core/components/custom/test/TestPlanCard.tsx` | 改造 | cycle/module 名称可点击跳转原生页（U-08 联动；小改） |
| `core/components/custom/test/PlanListView.tsx` | 🆕 | 计划列表视图（表格行：名称/负责人/日期/进度/关联/操作），与卡片视图切换 |

### 4.3 生成报告向导（U-03）交互约束

- **Step1 选计划**：计划下拉（默认取报告页当前选中计划或第一个计划）；无计划时提示"请先在测试计划页创建计划"，下一步禁用。
- **Step2 指标口径**：口径**说明**（只读提示，非选项，见 §9 决策记录）："分母口径：已分配用例（通过率=已通过/已执行；进度=已执行/已分配）"；复选框：☑ 包含趋势折线（include_trend）；☑ 同时生成 PDF（include_pdf，附注"生成 PDF 会落一条快照并附带下载链接"）。
- **Step3 命名与确认**：默认名 `${plan.name} ${YYYY-MM-DD HH:mm} 报告`（前端本地格式化，可编辑）；备注可选；摘要行（计划 · total · executed · pass_rate 预览）；[取消][生成报告]。
- 提交 → `store.generateReport` → 成功 toast"报告已生成" → 刷新 `reportSnapshots` → 关闭向导（可选：打开新快照详情）。

### 4.4 service 扩展点（`core/services/custom-api.service.ts`，新增 3 方法）

```ts
/** 手动生成命名快照（B-02）。body: {plan_id, name?, remark?, include_trend?, include_pdf?} */
async generateTestReport(ws: string, pid: string, body: any): Promise<any>
  // POST projectPath(ws, pid, "test-reports/")，body

/** 报告快照详情（GET test-reports/{pk}/）。 */
async fetchTestReportDetail(ws: string, pid: string, reportId: string): Promise<any>
  // GET projectPath(ws, pid, `test-reports/${reportId}/`)

/** 物理删除报告快照（B-03，DELETE test-reports/{pk}/）。 */
async deleteTestReport(ws: string, pid: string, reportId: string): Promise<any>
  // DELETE projectPath(ws, pid, `test-reports/${reportId}/`)
```

（`fetchTestReports` 已有，U-02 列表直接复用。）

### 4.5 store 扩展点（`core/store/custom/custom.store.ts`，新增）

```ts
// 数据仓库新增
reportDetail: DataObjectStore;          // 快照详情（选中后拉取）
// constructor 初始化 + resetOnSignOut() 同步清理

// action 新增
async generateReport(ws: string, pid: string, body: any): Promise<any>
  // const data = await customApiService.generateTestReport(...); await this.fetchReportSnapshots(ws, pid); return data;

async deleteReport(ws: string, pid: string, reportId: string): Promise<any>
  // const data = await customApiService.deleteTestReport(...);
  // if (this.reportDetail.data?.id === reportId) this.reportDetail.reset();
  // await this.fetchReportSnapshots(ws, pid); return data;

async fetchReportDetail(ws: string, pid: string, reportId: string): Promise<any>
  // 标准 DataObjectStore 加载模式（setLoading/setData/setError）

// 改造：refreshAfterExecution 追加 fetchReportSnapshots(ws, pid)
// （执行提交后会新增自动快照，报告列表需同步刷新）
```

### 4.6 权限矩阵落地（U-06）

| 入口 | ADMIN/MEMBER | GUEST | 实现 |
| --- | --- | --- | --- |
| 生成报告（主按钮/向导） | ✓ | 隐藏 | `useTestWritePermission` 为 false 时隐藏 |
| 报告列表/详情/PDF 下载（有 pdf_url） | ✓ | ✓ 可见 | 读接口 GUEST 可用；列表"打开/PDF"对 GUEST 保留 |
| 删除报告 | ✓ | 隐藏 | 行内删除按钮仅 `canWrite` 渲染 |
| 有权限但无计划（生成按钮） | ○ 禁用+tooltip | 隐藏 | `plans.length===0` → disabled + title"请先创建测试计划" |
| 快照无 pdf_url（PDF 下载） | ○ 禁用+tooltip | ○ 禁用 | disabled + title"该快照未生成 PDF（生成时未勾选）" |
| 计划/用例页写入口 | ✓ | 隐藏 | 沿用现状 + 空态只读提示 |

> GUEST 后端兜底：`ProjectEntityPermission` SAFE_METHODS 放行任意项目成员；POST/DELETE 仅 ADMIN/MEMBER。新增测试补充 GUEST 403 断言，确保 13/13 不回归（现测试仅覆盖 GET）。

### 4.7 i18n 新增 key 清单（`packages/i18n/src/locales/{zh-CN,en}/test.json`，同步维护）

| key | zh-CN | en |
| --- | --- | --- |
| `generateReport` | 生成报告 | Generate report |
| `reportList` | 报告列表 | Report list |
| `reportName` | 报告名称 | Report name |
| `generatedTime` | 生成时间 | Generated at |
| `generatedBy` | 生成人 | Generated by |
| `open` | 打开 | Open |
| `downloadPdf` | 下载 PDF | Download PDF |
| `deleteReportConfirm` | 确定删除该报告快照？此操作不可恢复。 | Delete this report snapshot? This cannot be undone. |
| `wizardStepPlan` | 选择计划 | Select plan |
| `wizardStepMetric` | 指标口径 | Metrics |
| `wizardStepConfirm` | 命名与确认 | Name & confirm |
| `nextStep` | 下一步 | Next |
| `previousStep` | 上一步 | Previous |
| `denominatorHint` | 分母口径：已分配用例（通过率=已通过/已执行；进度=已执行/已分配） | Denominator: assigned cases |
| `includeTrend` | 包含趋势折线 | Include trend chart |
| `includePdf` | 同时生成 PDF | Also generate PDF |
| `reportGenerated` | 报告已生成 | Report generated |
| `noReports` | 还没有生成报告 | No reports yet |
| `noReportsGuide` | 执行用例后系统会自动生成报告快照；也可以点击『生成报告』手动生成命名报告。 | Reports are generated automatically after execution, or click "Generate report". |
| `readOnlyHint` | 当前账号为只读权限，请联系项目管理员创建测试计划 | Read-only access. Contact a project admin to create test plans. |
| `snapshotBanner` | 报告快照 · 生成于 {time} · 生成人 {user} | Report snapshot · {time} · by {user} |
| `pdfNotAvailable` | 该快照未生成 PDF（生成时未勾选） | PDF was not generated for this snapshot |
| `cardView` | 卡片 | Card |
| `listView` | 列表 | List |
| `statusAll` | 全部 | All |
| `statusInProgress` | 进行中 | In progress |
| `statusNotStarted` | 未开始 | Not started |
| `statusCompleted` | 已完成 | Completed |
| `searchPlanPlaceholder` | 搜索计划… | Search plans… |
| `filterAllPlans` | 全部计划 | All plans |
| `generateReportTooltip` | 请先创建测试计划 | Create a test plan first |
| `guideWelcome` | 快速上手：{count} 步完成首次测试 | Quick start: {count} steps |
| `guideCreateCase` | ① 新建用例 | ① Create cases |
| `guideCreatePlan` | ② 新建测试计划并分配用例 | ② Create a plan and assign cases |
| `guideExecute` | ③ 执行用例 | ③ Execute cases |
| `guideViewReport` | ④ 查看/导出报告 | ④ View / export report |
| `guideGo` | 去创建 | Go |

---

## 5. 程序调用流程（时序图）

### 5.1 生成报告 → 快照落库 → 列表刷新 → 详情/PDF/删除

```mermaid
sequenceDiagram
    participant U as 用户(ADMIN/MEMBER)
    participant W as ReportGenerateWizard
    participant S as CustomRootStore
    participant API as CustomApiService
    participant V as TestReportViewSet
    participant RG as ReportGenerator
    participant DB as PostgreSQL

    U->>W: 点击「生成报告」Step1 选计划 → Step2 口径 → Step3 命名
    W->>S: generateReport(ws, pid, {plan_id, name, remark, include_trend, include_pdf})
    S->>API: generateTestReport(ws, pid, body)
    API->>V: POST /test-reports/ {plan_id, name, ...}
    V->>V: 校验 plan 属于当前项目（不存在→404）
    V->>RG: generate_named_snapshot(user, name, remark, include_trend, include_pdf)
    RG->>RG: aggregate()（v2 口径）
    RG->>DB: create TestReport(name=..., include_trend=...)
    alt include_pdf = true
        RG->>RG: build_pdf(persist_snapshot=False)（不重复落快照）
        RG->>DB: 回填 pdf_url
    end
    V-->>API: 201 {TestReport 快照}
    API-->>S: snapshot
    S->>API: fetchTestReports() GET /test-reports/
    API-->>S: 报告列表（含新快照）
    S-->>W: 刷新完成
    W-->>U: toast「报告已生成」+ 列表可见新快照

    U->>S: fetchReportDetail(ws, pid, reportId)
    S->>API: GET /test-reports/{pk}/
    API-->>S: 快照详情（distributions/pdf_url）
    S-->>U: ReportSnapshotDetail 渲染（标注快照生成时间/生成人）
    U->>U: 下载 PDF → window.open(pdf_url)（已有 pdf_url 直接打开，不落新快照）

    U->>S: deleteReport(ws, pid, reportId)（二次确认后）
    S->>API: deleteTestReport(ws, pid, reportId)
    API->>V: DELETE /test-reports/{pk}/ → perform_destroy
    V->>DB: instance.delete(soft=False) 物理删除
    V-->>API: 204
    API-->>S: 204
    S->>API: fetchTestReports() 刷新列表
    S-->>U: 列表移除该行
```

### 5.2 执行后自动快照 → 报告列表联动（改造点）

```
ExecutionBoard 批量提交 → store.bulkExecute → POST executions（触发点 A 自动落快照，name=默认名）
→ store.refreshAfterExecution（追加 fetchReportSnapshots）→ 报告列表区出现新自动快照
```

---

## 6. 依赖包清单

| 包 | 状态 | 说明 |
| --- | --- | --- |
| `recharts`（前端） | 已存在 | 列表迷你趋势、快照详情图表复用，**不新增** |
| `reportlab`（后端） | 已存在 | PDF 生成沿用，**不新增** |
| `lucide-react`（前端） | 已存在 | 主按钮 Plus 图标等，**不新增** |
| 其它 | 无 | 本迭代**零新增第三方依赖** |

---

## 7. 任务列表（按依赖排序，工程师直接开工）

> ⚠️ 按架构师任务分解规范（硬上限 5 个任务、每任务 ≥3 文件、按功能分层），本增量压缩为 **5 个任务**；每个任务内含多个子项（对应 PRD U-*/B-*），工程师按子项逐一实现即可。若团队偏好更细粒度，可按下表"子项"行拆分为 8~12 个任务（依赖关系不变）。

### T01 后端数据层：模型 + migration 0003 + 序列化器 + ReportGenerator（B-01 前置，P0）

- **文件**：`apps/api/plane/testmanagement/models/test_report.py`、`apps/api/plane/testmanagement/migrations/0003_testreport_name_remark_include_trend.py`（新增）、`apps/api/plane/testmanagement/serializers/report.py`、`apps/api/plane/testmanagement/services/report_generator.py`
- **依赖**：无（0002 已存在）
- **子项**：① TestReport 加 `name/remark/include_trend`；② migration 0003 生成并 `makemigrations && migrate` 通过；③ TestReportSerializer 加 3 个可写字段 + `display_name/plan_name/generated_by_email` 只读字段（`fields` 由 `__all__` 改显式列表）；④ `ReportGenerator.snapshot()` 支持 `name` 参数 + 默认名规则 + 去重更新路径回填空 name；⑤ 新增 `generate_named_snapshot()`（不走去重、PDF 可选）；⑥ `build_pdf()` 加 `persist_snapshot` 参数（默认 True 保持触发点 B 行为）。
- **完成标准**：`python manage.py makemigrations testmanagement && migrate` 通过；旧快照 `name=""` 序列化输出 `display_name` 正确；`GET test-plans/{pk}/report/pdf/` 行为不变（仍落快照）；手动生成返回新行（不受 30 分钟去重影响）。

### T02 后端 API：POST/DELETE 端点 + 路由 + 自测（B-02/B-03，P0）

- **文件**：`apps/api/plane/testmanagement/views/report.py`、`apps/api/plane/api/urls/testmanagement.py`、`apps/api/plane/testmanagement/tests/test_v2_1_report.py`（新增）
- **依赖**：T01
- **子项**：① `TestReportViewSet.create`（校验 plan 属项目 → `generate_named_snapshot` → 201）；② `perform_destroy`（`delete(soft=False)` 物理删除）；③ urls 映射 `{"get":"list","post":"create"}` 与 `{"get":"retrieve","delete":"destroy"}`；④ pytest 覆盖：POST 命名/缺省名/仅 JSON 快照/include_pdf 回填 pdf_url/手动生成不受去重窗口影响/DELETE 物理删除（`all_objects` 亦不可见）/GUEST POST+DELETE 403/GET 列表与详情含新字段。
- **完成标准**：`pytest apps/api/plane/testmanagement/tests/test_v2_1_report.py` 全绿；curl 冒烟：生成 → 列表 → 详情 → 删除全链路；GUEST 403；原 17 pytest 不回归。

### T03 前端数据层：service + store + i18n（U-02/U-03/U-05 数据底座，P0）

- **文件**：`apps/web/core/services/custom-api.service.ts`、`apps/web/core/store/custom/custom.store.ts`、`packages/i18n/src/locales/zh-CN/test.json`、`packages/i18n/src/locales/en/test.json`
- **依赖**：T02（接口契约稳定）
- **子项**：① service 新增 `generateTestReport/fetchTestReportDetail/deleteTestReport`（沿用 this.get/post/delete 模式）；② store 新增 `reportDetail: DataObjectStore` + `generateReport/deleteReport/fetchReportDetail` action + `resetOnSignOut` 清理；③ `refreshAfterExecution` 追加 `fetchReportSnapshots`；④ i18n §4.7 全部新增 key 双语言就绪。
- **完成标准**：`pnpm typecheck`（web）通过；store action 与 service 签名一致；zh-CN/en key 一一对应、无冲突。

### T04 前端报告页核心：列表区 + 生成向导 + 快照详情 + 删除（U-02/U-03/U-04/U-05/U-06/U-07，P0）

- **文件**：`app/(all)/.../test/reports/page.tsx`、`core/components/custom/test/ReportListSection.tsx`（🆕）、`core/components/custom/test/ReportGenerateWizard.tsx`（🆕）、`core/components/custom/test/ReportSnapshotDetail.tsx`（🆕）、`core/components/custom/test/MiniTrendSparkline.tsx`（🆕）、`core/components/custom/test/TestPageHeader.tsx`（🆕，先在报告页落地）
- **依赖**：T03
- **子项**：① 页头统一「标题 + 主按钮」；② 报告列表区置顶（列：名称/计划/生成时间/生成人/通过率+迷你趋势/操作；筛选：全部计划/仅当前计划；GUEST 隐藏删除、可见打开/PDF）；③ 三步生成向导（口径说明 + 趋势/PDF 复选 + 默认名可编辑）；④ 快照详情（复用 Charts，标注"快照生成时间/生成人"，PDF 下载：有 pdf_url 直接打开、无则禁用+tooltip）；⑤ 删除二次确认 + 物理删除 + 列表刷新；⑥ 空态（无报告 → 引导文案 + 主按钮；GUEST → 只读提示）。
- **完成标准**：前端 23 断言不回归；手工冒烟：ADMIN 生成→列表刷新→打开详情→下载 PDF→删除全链路；GUEST 看不到生成/删除按钮、可看列表与 PDF。

### T05 前端集成与页面增强：三页主按钮 + 计划页视图/搜索 + 权限/空态 + 联调（U-01/U-06/U-07/U-08，P0）

- **文件**：`app/(all)/.../test/plans/page.tsx`、`app/(all)/.../test/cases/page.tsx`、`core/components/custom/test/TestPageHeader.tsx`（复用至三页）、`core/components/custom/test/TestPlanCard.tsx`（cycle/module 可点击跳转）、`core/components/custom/test/PlanListView.tsx`（🆕 列表视图）、`app/(all)/.../test/reports/page.tsx`（微调）
- **依赖**：T03、T04
- **子项**：① plans/cases/reports 三页统一 `TestPageHeader`（Plus 图标 + primary 主色 + 常驻；GUEST 隐藏）；② 计划页：卡片/列表视图切换（分段控件，默认卡片，组件状态记忆）+ 关键词搜索（前端过滤名称）+ 状态筛选（全部/进行中 0<progress<100/未开始=0/已完成=100）+ 列表视图行操作（详情/编辑/删除）；③ 计划/用例页空态 + GUEST 只读提示；④ 权限矩阵落地（写入口隐藏、有条件禁用+tooltip）；⑤ 集成联调：全链路冒烟（建计划→分配→执行→自动快照进列表→手动生成→详情→PDF→删除；GUEST 只读；ADMIN 三 Tab 首屏可见主按钮）。
- **完成标准**：`pnpm lint` / `pnpm typecheck`（web）通过；三页主按钮常驻；GUEST 全模块只读；v2 既有功能（分配/执行/提单/跳转）无回归；文档与实现一致。

### 任务依赖图

```mermaid
graph TD
    T01 --> T02 --> T03 --> T04 --> T05
```

> 说明：后端→前端→集成天然线性；T03 依赖 T02 的接口契约（先定 POST/DELETE 契约再写前端）；T05 依赖 T03（数据层）与 T04（报告页组件）后做三页统一与联调。

---

## 8. 共享知识 / 跨文件约定

1. **URL 风格**：`/api/v1/workspaces/{slug}/projects/{projectId}/test-*`，不出现应用名前缀；新增端点沿用该命名空间。
2. **鉴权**：沿用 `X-Api-Key` + Session Cookie（前端 `APIService` 自动处理）；测试端点不另做鉴权。权限由 `ProjectEntityPermission` 兜底：SAFE_METHODS 任意项目成员（含 GUEST），POST/DELETE 仅 ADMIN/MEMBER。
3. **错误格式**：DRF 标准 `{"detail": ...}` / `{"errors": {...}}`；前端 `custom-api.service` 统一 `throw err?.response?.data`，组件层捕获展示。新增错误码约定：404 `计划不存在或不属于当前项目`；403 由权限类返回。
4. **i18n**：key 前缀 `test.`，zh-CN 与 en 同步；组件内只用 `t("test.xxx")`；新增 key 见 §4.7。
5. **物理删除注意点**：报告删除必须 `instance.delete(soft=False)`（硬删）；`soft=True`（默认）会触发 `soft_delete_related_objects` 异步任务且 `all_objects` 仍可见，**不满足"物理删除"确认决策**。TestReport 无子表，硬删无级联风险。
6. **快照语义**：手动生成（POST test-reports/）**不走** 30 分钟去重窗口（用户显式动作必须产生新行）；自动快照（触发点 A/B）保持去重逻辑不变。
7. **口径**：`total=已分配用例数(PlanCase)`、`executed=有最新执行的已分配用例去重数`、`progress=executed/total`、`pass_rate=passed/executed`（v2 硬约束，本次**不参数化**，向导中作为说明展示）。
8. **列表契约**：DRF 未开分页，list 端点返回**裸数组**（v2 §10.8）；报告列表默认按 `generated_at` 倒序展示最近 20 条即可（"加载更多"为 P1，避免 P0 引入分页契约变化）。
9. **store 约定**：服务端数据进 DataListStore/DataObjectStore，UI 状态进组件本地 state 或 UI store；action 成功后刷新对应列表；`resetOnSignOut` 同步清理新增仓库。
10. **PDF 打开约定**：`pdf_url` 以 `http` 开头直接 `window.open`；相对路径拼 `${API_BASE_URL}/${url.replace(/^\//,"")}`（沿用 ReportSummary 现有 onExportPdf 模式）。

---

## 9. 待明确事项与风险

| # | 事项 | 决策/假设 | 风险与缓解 |
| --- | --- | --- | --- |
| 1 | 自动落快照的 name 默认规则 | `{plan.name} {YYYY-MM-DD HH:mm} 报告`（本地时区）；去重更新不改名 | 低：旧数据 `display_name` 回退兜底；如需"自动快照不命名"可后续加配置 |
| 2 | 分母口径是否可选（PRD 向导 Step2 有 radio） | **本次固定 v2 口径（已分配用例）**，向导以只读"口径说明"展示；不参数化 | 若客户要求"全部执行记录"分母 → P1 参数化（影响快照可比性与趋势一致性，需产品确认后单独排期）。**已向 team-lead 标注** |
| 3 | 删除报告是否影响执行历史 | **不影响**：仅物理删除快照行；计划/用例/执行/其它快照均不动 | 低：删除后趋势线少一个点（符合"报告即资产可删除"语义） |
| 4 | 快照无 pdf_url 时下载 PDF 的行为 | **禁用 + tooltip**（"该快照未生成 PDF"），不调触发点 B（避免用当前数据冒充历史快照、避免污染趋势） | 若客户希望"缺 PDF 也能补生成" → 需明确提示会落一条**新**快照，P1 选项 |
| 5 | include_trend 存储但 PDF 内嵌趋势图 | P0 仅快照自描述 + 前端详情渲染开关；PDF 内嵌趋势图为 **P1**（现有 PDF 模板不含图表） | 低：不影响 P0 验收（U-03 ② 仅要求"是否含趋势"选项存在并生效于详情渲染） |
| 6 | 报告列表分页 | P0 取最近 20 条（裸数组契约不变）；"加载更多/分页" **P1** | 低：单项目快照量级小（自动快照有去重窗口） |
| 7 | 首次使用引导条（U-07 §4.2） | 组件本地 state（会话级，可关闭），不落库 | 低：仅当 计划数=0 且 用例数=0 时展示 |
| 8 | 生成按钮"未选计划"禁用语义 | 按钮级 gating = `plans.length===0`（禁用+tooltip"请先创建测试计划"）；有计划的场景由向导 Step1 内选计划（默认当前选中） | 比 PRD 原文（"未选择任何计划时禁用"）更可用，向导 Step1 本身就是选计划；已在文档标注 |
| 9 | 计划页搜索为前端过滤 | 后端 `test-plans` list 无 `q` 参数；计划量级小，前端客户端过滤即可，**零后端改动** | 低；若计划量级增长可 P1 加 `?q=` |
| 10 | 旧快照 `generated_by` 可能为空（历史数据） | `generated_by_email` 序列化默认 `""`，前端展示 `-` | 低 |
| 11 | 前端无浏览器自动化测试 | 沿用 v2 结论：以手工/脚本冒烟为准（截图入 `D:/项目/test/ui-smoke/`），不纳入 CI | 与 v2 一致，QA 回归时覆盖 |
| 12 | 权限回归 | 新增 GUEST 403 断言（POST/DELETE test-reports/），确保 v2 13/13 不回归 | 已纳入 T02 完成标准 |

---

## 附：涉及文件总览

| 文件 | 状态 | 说明 |
| --- | --- | --- |
| `apps/api/plane/testmanagement/models/test_report.py` | 改造 | name/remark/include_trend |
| `apps/api/plane/testmanagement/migrations/0003_*.py` | 🆕 | 3 字段 |
| `apps/api/plane/testmanagement/serializers/report.py` | 改造 | 可写 name/remark/include_trend + 只读 display_name/plan_name/generated_by_email |
| `apps/api/plane/testmanagement/services/report_generator.py` | 改造 | snapshot(name) + generate_named_snapshot + build_pdf(persist_snapshot) |
| `apps/api/plane/testmanagement/views/report.py` | 改造 | create + perform_destroy |
| `apps/api/plane/api/urls/testmanagement.py` | 改造 | POST/DELETE 路由 |
| `apps/api/plane/testmanagement/tests/test_v2_1_report.py` | 🆕 | 后端自测 |
| `apps/web/core/services/custom-api.service.ts` | 改造 | 3 方法 |
| `apps/web/core/store/custom/custom.store.ts` | 改造 | reportDetail + 3 action + refreshAfterExecution |
| `packages/i18n/src/locales/zh-CN/test.json` | 改造 | 新增 key |
| `packages/i18n/src/locales/en/test.json` | 改造 | 新增 key |
| `apps/web/app/(all)/.../test/reports/page.tsx` | 改造 | 报告页重构 |
| `apps/web/app/(all)/.../test/plans/page.tsx` | 改造 | 主按钮 + 视图/搜索/筛选/空态 |
| `apps/web/app/(all)/.../test/cases/page.tsx` | 改造 | 主按钮 + 空态 |
| `core/components/custom/test/TestPageHeader.tsx` | 🆕 | 共享页头 |
| `core/components/custom/test/ReportListSection.tsx` | 🆕 | 报告列表区 |
| `core/components/custom/test/MiniTrendSparkline.tsx` | 🆕 | 迷你趋势 |
| `core/components/custom/test/ReportGenerateWizard.tsx` | 🆕 | 三步向导 |
| `core/components/custom/test/ReportSnapshotDetail.tsx` | 🆕 | 快照详情 |
| `core/components/custom/test/PlanListView.tsx` | 🆕 | 计划列表视图 |
| `core/components/custom/test/TestPlanCard.tsx` | 改造 | cycle/module 跳转 |
| `core/components/custom/test/ReportSummary.tsx` / `Charts.tsx` / `ExecutionBoard.tsx` / `use-test-permission.ts` | ✅ 复用 | 不动 |

## 附：提取产物

- 类图：`docs/class-diagram-v2-ui.mermaid`
- 时序图：`docs/sequence-diagram-v2-ui.mermaid`
