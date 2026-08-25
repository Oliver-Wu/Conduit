/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
// 自研模块（测试 / 资源 / Jenkins）MobX 状态仓库。
// 约定：服务端数据由 CustomApiService 拉取；模块级 UI 状态（抽屉/选中项）单独维护。
import { action, makeObservable, observable, runInAction } from "mobx";
// services
import { customApiService } from "@/services/custom-api.service";

export interface TCustomDataStore<T> {
  data: T;
  isLoading: boolean;
  error: string | null;
  setData: (data: T) => void;
  setLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
}

// 列表型数据仓库（服务端数据 + 加载态）
export class DataListStore<T = any> implements TCustomDataStore<T[]> {
  data: T[] = [];
  isLoading = false;
  error: string | null = null;

  constructor() {
    makeObservable(this, {
      data: observable.shallow,
      isLoading: observable,
      error: observable,
      setData: action,
      setLoading: action,
      setError: action,
      reset: action,
    });
  }

  setData(data: T[]) {
    this.data = data;
  }

  setLoading(isLoading: boolean) {
    this.isLoading = isLoading;
  }

  setError(error: string | null) {
    this.error = error;
  }

  reset() {
    this.data = [];
    this.error = null;
    this.isLoading = false;
  }
}

// 单对象数据仓库（报告等）
export class DataObjectStore<T = any> implements TCustomDataStore<T | null> {
  data: T | null = null;
  isLoading = false;
  error: string | null = null;

  constructor() {
    makeObservable(this, {
      data: observable,
      isLoading: observable,
      error: observable,
      setData: action,
      setLoading: action,
      setError: action,
      reset: action,
    });
  }

  setData(data: T | null) {
    this.data = data;
  }

  setLoading(isLoading: boolean) {
    this.isLoading = isLoading;
  }

  setError(error: string | null) {
    this.error = error;
  }

  reset() {
    this.data = null;
    this.error = null;
    this.isLoading = false;
  }
}

// 模块级 UI 状态：测试用例抽屉
export class TestCaseUIStore {
  selectedCaseId: string | null = null;
  drawerOpen = false;

  constructor() {
    makeObservable(this, {
      selectedCaseId: observable,
      drawerOpen: observable,
      setSelectedCaseId: action,
      setDrawerOpen: action,
    });
  }

  setSelectedCaseId(id: string | null) {
    this.selectedCaseId = id;
    this.drawerOpen = !!id;
  }

  setDrawerOpen(open: boolean) {
    this.drawerOpen = open;
  }
}

// 模块级 UI 状态：测试计划选中项 / 详情抽屉 / 表单模式
export class TestPlanUIStore {
  selectedPlanId: string | null = null;
  detailDrawerOpen = false;
  formMode: "create" | "edit" = "create";

  constructor() {
    makeObservable(this, {
      selectedPlanId: observable,
      detailDrawerOpen: observable,
      formMode: observable,
      setSelectedPlanId: action,
      setDetailDrawerOpen: action,
      setFormMode: action,
    });
  }

  setSelectedPlanId(id: string | null) {
    this.selectedPlanId = id;
  }

  setDetailDrawerOpen(open: boolean) {
    this.detailDrawerOpen = open;
  }

  setFormMode(mode: "create" | "edit") {
    this.formMode = mode;
  }
}

// 模块级 UI 状态：用例选择器（计划内批量分配）
export class TestCaseSelectorUIStore {
  open = false;
  selectedCaseIds: string[] = [];

  constructor() {
    makeObservable(this, {
      open: observable,
      selectedCaseIds: observable,
      setOpen: action,
      setSelectedCaseIds: action,
      toggleCase: action,
      reset: action,
    });
  }

  setOpen(open: boolean) {
    this.open = open;
    if (!open) this.selectedCaseIds = [];
  }

  setSelectedCaseIds(ids: string[]) {
    this.selectedCaseIds = ids;
  }

  toggleCase(id: string) {
    if (this.selectedCaseIds.includes(id)) {
      this.selectedCaseIds = this.selectedCaseIds.filter((x) => x !== id);
    } else {
      this.selectedCaseIds = [...this.selectedCaseIds, id];
    }
  }

  reset() {
    this.open = false;
    this.selectedCaseIds = [];
  }
}

// 模块级 UI 状态：执行历史抽屉
export class ExecutionUIStore {
  historyCaseId: string | null = null;
  historyDrawerOpen = false;

  constructor() {
    makeObservable(this, {
      historyCaseId: observable,
      historyDrawerOpen: observable,
      setHistoryCaseId: action,
      setHistoryDrawerOpen: action,
    });
  }

  setHistoryCaseId(id: string | null) {
    this.historyCaseId = id;
    this.historyDrawerOpen = !!id;
  }

  setHistoryDrawerOpen(open: boolean) {
    this.historyDrawerOpen = open;
  }
}

// 模块级 UI 状态：资源技能抽屉
export class ResourceSkillUIStore {
  selectedMemberId: string | null = null;
  drawerOpen = false;

  constructor() {
    makeObservable(this, {
      selectedMemberId: observable,
      drawerOpen: observable,
      setSelectedMemberId: action,
      setDrawerOpen: action,
    });
  }

  setSelectedMemberId(id: string | null) {
    this.selectedMemberId = id;
    this.drawerOpen = !!id;
  }

  setDrawerOpen(open: boolean) {
    this.drawerOpen = open;
  }
}

// 模块级 UI 状态：资源矩阵选中成员
export class ResourceMatrixUIStore {
  selectedMemberId: string | null = null;

  constructor() {
    makeObservable(this, {
      selectedMemberId: observable,
      setSelectedMemberId: action,
    });
  }

  setSelectedMemberId(id: string | null) {
    this.selectedMemberId = id;
  }
}

// 自研模块根状态：聚合全部数据仓库与 UI 状态
export class CustomRootStore {
  // UI 状态
  testCaseUI: TestCaseUIStore;
  testPlanUI: TestPlanUIStore;
  testCaseSelectorUI: TestCaseSelectorUIStore;
  executionUI: ExecutionUIStore;
  resourceSkillUI: ResourceSkillUIStore;
  resourceMatrixUI: ResourceMatrixUIStore;
  // 数据仓库
  testPlans: DataListStore;
  testPlanDetail: DataObjectStore;
  planCases: DataListStore;
  testCases: DataListStore;
  testSuites: DataListStore;
  executions: DataListStore;
  testReport: DataObjectStore;
  reportDetail: DataObjectStore;
  reportSnapshots: DataListStore;
  coverage: DataListStore;
  skillTags: DataListStore;
  memberSkills: DataListStore;
  capacity: DataListStore;
  allocations: DataListStore;
  matrix: DataObjectStore;
  jenkinsInstances: DataListStore;
  jenkinsJobs: DataListStore;
  jenkinsLogs: DataObjectStore;

  constructor() {
    this.testCaseUI = new TestCaseUIStore();
    this.testPlanUI = new TestPlanUIStore();
    this.testCaseSelectorUI = new TestCaseSelectorUIStore();
    this.executionUI = new ExecutionUIStore();
    this.resourceSkillUI = new ResourceSkillUIStore();
    this.resourceMatrixUI = new ResourceMatrixUIStore();
    this.testPlans = new DataListStore();
    this.testPlanDetail = new DataObjectStore();
    this.planCases = new DataListStore();
    this.testCases = new DataListStore();
    this.testSuites = new DataListStore();
    this.executions = new DataListStore();
    this.testReport = new DataObjectStore();
    this.reportDetail = new DataObjectStore();
    this.reportSnapshots = new DataListStore();
    this.coverage = new DataListStore();
    this.skillTags = new DataListStore();
    this.memberSkills = new DataListStore();
    this.capacity = new DataListStore();
    this.allocations = new DataListStore();
    this.matrix = new DataObjectStore();
    this.jenkinsInstances = new DataListStore();
    this.jenkinsJobs = new DataListStore();
    this.jenkinsLogs = new DataObjectStore();
  }

  resetOnSignOut() {
    this.testPlans.reset();
    this.testPlanDetail.reset();
    this.planCases.reset();
    this.testCases.reset();
    this.testSuites.reset();
    this.executions.reset();
    this.testReport.reset();
    this.reportDetail.reset();
    this.reportSnapshots.reset();
    this.coverage.reset();
    this.skillTags.reset();
    this.memberSkills.reset();
    this.capacity.reset();
    this.allocations.reset();
    this.matrix.reset();
    this.jenkinsInstances.reset();
    this.jenkinsJobs.reset();
    this.jenkinsLogs.reset();
  }

  // ==================== 测试计划 ====================
  async fetchTestPlans(workspaceSlug: string, projectId: string) {
    this.testPlans.setLoading(true);
    try {
      const data = await customApiService.fetchTestPlans(workspaceSlug, projectId);
      runInAction(() => {
        this.testPlans.setData(data);
        this.testPlans.setError(null);
      });
    } catch (err: any) {
      runInAction(() => {
        this.testPlans.setError(err?.error || "获取测试计划失败");
      });
    } finally {
      runInAction(() => this.testPlans.setLoading(false));
    }
  }

  async createTestPlan(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.createTestPlan(workspaceSlug, projectId, body);
    await this.fetchTestPlans(workspaceSlug, projectId);
    return data;
  }

  async updateTestPlan(workspaceSlug: string, projectId: string, planId: string, body: any) {
    const data = await customApiService.updateTestPlan(workspaceSlug, projectId, planId, body);
    await this.fetchTestPlans(workspaceSlug, projectId);
    return data;
  }

  async deleteTestPlan(workspaceSlug: string, projectId: string, planId: string) {
    const data = await customApiService.deleteTestPlan(workspaceSlug, projectId, planId);
    await this.fetchTestPlans(workspaceSlug, projectId);
    return data;
  }

  async fetchTestPlanDetail(workspaceSlug: string, projectId: string, planId: string) {
    this.testPlanDetail.setLoading(true);
    try {
      const data = await customApiService.fetchTestPlanDetail(workspaceSlug, projectId, planId);
      runInAction(() => {
        this.testPlanDetail.setData(data);
        this.testPlanDetail.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.testPlanDetail.setError(err?.error || "获取计划详情失败"));
    } finally {
      runInAction(() => this.testPlanDetail.setLoading(false));
    }
  }

  // ==================== 计划-用例分配 ====================
  async fetchPlanCases(workspaceSlug: string, projectId: string, planId: string, params: Record<string, string> = {}) {
    this.planCases.setLoading(true);
    try {
      const data = await customApiService.fetchPlanCases(workspaceSlug, projectId, planId, params);
      runInAction(() => {
        this.planCases.setData(data);
        this.planCases.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.planCases.setError(err?.error || "获取计划用例失败"));
    } finally {
      runInAction(() => this.planCases.setLoading(false));
    }
  }

  async assignCases(workspaceSlug: string, projectId: string, planId: string, caseIds: string[], assignedTo?: string) {
    const data = await customApiService.assignCases(workspaceSlug, projectId, planId, caseIds, assignedTo);
    await Promise.all([
      this.fetchPlanCases(workspaceSlug, projectId, planId),
      this.fetchTestPlans(workspaceSlug, projectId),
      this.fetchTestPlanDetail(workspaceSlug, projectId, planId),
    ]);
    return data;
  }

  async updatePlanCase(workspaceSlug: string, projectId: string, planId: string, casePk: string, body: any) {
    const data = await customApiService.updatePlanCase(workspaceSlug, projectId, planId, casePk, body);
    await this.fetchPlanCases(workspaceSlug, projectId, planId);
    return data;
  }

  async removePlanCase(workspaceSlug: string, projectId: string, planId: string, casePk: string) {
    const data = await customApiService.removePlanCase(workspaceSlug, projectId, planId, casePk);
    await Promise.all([
      this.fetchPlanCases(workspaceSlug, projectId, planId),
      this.fetchTestPlans(workspaceSlug, projectId),
      this.fetchTestPlanDetail(workspaceSlug, projectId, planId),
    ]);
    return data;
  }

  // ==================== 用例 ====================
  async fetchTestCases(workspaceSlug: string, projectId: string, params: Record<string, string> = {}) {
    this.testCases.setLoading(true);
    try {
      const data = await customApiService.fetchTestCases(workspaceSlug, projectId, params);
      runInAction(() => {
        this.testCases.setData(data);
        this.testCases.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.testCases.setError(err?.error || "获取用例失败"));
    } finally {
      runInAction(() => this.testCases.setLoading(false));
    }
  }

  async createTestCase(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.createTestCase(workspaceSlug, projectId, body);
    await this.fetchTestCases(workspaceSlug, projectId);
    return data;
  }

  async updateTestCase(workspaceSlug: string, projectId: string, caseId: string, body: any) {
    const data = await customApiService.updateTestCase(workspaceSlug, projectId, caseId, body);
    await this.fetchTestCases(workspaceSlug, projectId);
    return data;
  }

  async deleteTestCase(workspaceSlug: string, projectId: string, caseId: string) {
    const data = await customApiService.deleteTestCase(workspaceSlug, projectId, caseId);
    await this.fetchTestCases(workspaceSlug, projectId);
    return data;
  }

  async fetchTestSuites(workspaceSlug: string, projectId: string) {
    this.testSuites.setLoading(true);
    try {
      const data = await customApiService.fetchTestSuites(workspaceSlug, projectId);
      runInAction(() => {
        this.testSuites.setData(data);
        this.testSuites.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.testSuites.setError(err?.error || "获取用例目录失败"));
    } finally {
      runInAction(() => this.testSuites.setLoading(false));
    }
  }

  // ==================== 执行 / 提单 ====================
  async createExecution(workspaceSlug: string, projectId: string, planId: string, body: any) {
    const data = await customApiService.createExecution(workspaceSlug, projectId, planId, body);
    await this.refreshAfterExecution(workspaceSlug, projectId, planId);
    return data;
  }

  /** 批量执行：提交后刷新执行历史/分配列表/报告。 */
  async bulkExecute(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    executions: Array<{ case_id: string; result: string; comment?: string }>
  ) {
    const data = await customApiService.bulkExecute(workspaceSlug, projectId, planId, executions);
    await this.refreshAfterExecution(workspaceSlug, projectId, planId);
    return data;
  }

  /** 执行提交/改判后统一刷新：执行历史 + 计划用例（latest_execution）+ 报告 + 计划进度 + 报告快照列表。 */
  async refreshAfterExecution(workspaceSlug: string, projectId: string, planId: string) {
    await Promise.all([
      this.fetchExecutions(workspaceSlug, projectId, { plan: planId }),
      this.fetchPlanCases(workspaceSlug, projectId, planId),
      this.fetchTestReport(workspaceSlug, projectId, planId),
      this.fetchTestPlans(workspaceSlug, projectId),
      this.fetchReportSnapshots(workspaceSlug, projectId),
    ]);
  }

  async fetchExecutions(workspaceSlug: string, projectId: string, params: Record<string, string> = {}) {
    this.executions.setLoading(true);
    try {
      const data = await customApiService.fetchTestExecutions(workspaceSlug, projectId, params);
      runInAction(() => {
        this.executions.setData(data);
        this.executions.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.executions.setError(err?.error || "获取执行历史失败"));
    } finally {
      runInAction(() => this.executions.setLoading(false));
    }
  }

  async updateExecution(workspaceSlug: string, projectId: string, planId: string, executionId: string, body: any) {
    const data = await customApiService.updateTestExecution(workspaceSlug, projectId, executionId, body);
    await this.refreshAfterExecution(workspaceSlug, projectId, planId);
    return data;
  }

  async raiseDefect(workspaceSlug: string, projectId: string, executionId: string) {
    return customApiService.raiseDefect(workspaceSlug, projectId, executionId);
  }

  // ==================== 报告 ====================
  async fetchTestReport(workspaceSlug: string, projectId: string, planId: string) {
    this.testReport.setLoading(true);
    try {
      const data = await customApiService.fetchTestReport(workspaceSlug, projectId, planId);
      runInAction(() => {
        this.testReport.setData(data);
        this.testReport.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.testReport.setError(err?.error || "获取报告失败"));
    } finally {
      runInAction(() => this.testReport.setLoading(false));
    }
  }

  async fetchTestReportPdf(workspaceSlug: string, projectId: string, planId: string) {
    return customApiService.fetchTestReportPdf(workspaceSlug, projectId, planId);
  }

  async fetchReportSnapshots(workspaceSlug: string, projectId: string, planId?: string) {
    this.reportSnapshots.setLoading(true);
    try {
      const data = await customApiService.fetchTestReports(workspaceSlug, projectId, planId);
      runInAction(() => {
        this.reportSnapshots.setData(data);
        this.reportSnapshots.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.reportSnapshots.setError(err?.error || "获取报告快照失败"));
    } finally {
      runInAction(() => this.reportSnapshots.setLoading(false));
    }
  }

  /** 手动生成命名快照（B-02）：生成后刷新报告列表，返回新快照。 */
  async generateReport(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.generateTestReport(workspaceSlug, projectId, body);
    await this.fetchReportSnapshots(workspaceSlug, projectId);
    return data;
  }

  /** 物理删除报告快照（B-03）：删除后刷新列表（若正查看该快照则清空详情）。 */
  async deleteReport(workspaceSlug: string, projectId: string, reportId: string) {
    const data = await customApiService.deleteTestReport(workspaceSlug, projectId, reportId);
    if (this.reportDetail.data?.id === reportId) {
      this.reportDetail.reset();
    }
    await this.fetchReportSnapshots(workspaceSlug, projectId);
    return data;
  }

  /** 报告快照详情（GET test-reports/{pk}/）。 */
  async fetchReportDetail(workspaceSlug: string, projectId: string, reportId: string) {
    this.reportDetail.setLoading(true);
    try {
      const data = await customApiService.fetchTestReportDetail(workspaceSlug, projectId, reportId);
      runInAction(() => {
        this.reportDetail.setData(data);
        this.reportDetail.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.reportDetail.setError(err?.error || "获取报告详情失败"));
    } finally {
      runInAction(() => this.reportDetail.setLoading(false));
    }
  }

  async fetchCoverage(workspaceSlug: string, projectId: string, planId: string) {
    this.coverage.setLoading(true);
    try {
      const data = await customApiService.fetchCoverage(workspaceSlug, projectId, planId);
      runInAction(() => {
        this.coverage.setData(data);
        this.coverage.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.coverage.setError(err?.error || "获取覆盖度失败"));
    } finally {
      runInAction(() => this.coverage.setLoading(false));
    }
  }

  /** 前端导出报告 JSON（下载 Blob）。 */
  exportReportJson(report: any) {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `test-report-${report?.plan_id || "plan"}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // ==================== 资源：技能 ====================
  async fetchSkillTags(workspaceSlug: string, projectId: string) {
    this.skillTags.setLoading(true);
    try {
      const data = await customApiService.fetchSkillTags(workspaceSlug, projectId);
      runInAction(() => {
        this.skillTags.setData(data);
        this.skillTags.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.skillTags.setError(err?.error || "获取技能枚举失败"));
    } finally {
      runInAction(() => this.skillTags.setLoading(false));
    }
  }

  async createSkillTag(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.createSkillTag(workspaceSlug, projectId, body);
    await this.fetchSkillTags(workspaceSlug, projectId);
    return data;
  }

  async fetchMemberSkills(workspaceSlug: string, projectId: string) {
    this.memberSkills.setLoading(true);
    try {
      const data = await customApiService.fetchMemberSkills(workspaceSlug, projectId);
      runInAction(() => {
        this.memberSkills.setData(data);
        this.memberSkills.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.memberSkills.setError(err?.error || "获取成员技能失败"));
    } finally {
      runInAction(() => this.memberSkills.setLoading(false));
    }
  }

  async createMemberSkill(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.createMemberSkill(workspaceSlug, projectId, body);
    await this.fetchMemberSkills(workspaceSlug, projectId);
    return data;
  }

  // ==================== 资源：产能 ====================
  async fetchCapacity(workspaceSlug: string, projectId: string) {
    this.capacity.setLoading(true);
    try {
      const data = await customApiService.fetchCapacity(workspaceSlug, projectId);
      runInAction(() => {
        this.capacity.setData(data);
        this.capacity.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.capacity.setError(err?.error || "获取产能失败"));
    } finally {
      runInAction(() => this.capacity.setLoading(false));
    }
  }

  async createCapacity(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.createCapacity(workspaceSlug, projectId, body);
    await this.fetchCapacity(workspaceSlug, projectId);
    return data;
  }

  // ==================== 资源：分配矩阵 ====================
  async fetchMatrix(workspaceSlug: string, projectId: string) {
    this.matrix.setLoading(true);
    try {
      const data = await customApiService.fetchMatrix(workspaceSlug, projectId);
      runInAction(() => {
        this.matrix.setData(data);
        this.matrix.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.matrix.setError(err?.error || "获取分配矩阵失败"));
    } finally {
      runInAction(() => this.matrix.setLoading(false));
    }
  }

  async fetchAllocations(workspaceSlug: string, projectId: string) {
    this.allocations.setLoading(true);
    try {
      const data = await customApiService.fetchAllocations(workspaceSlug, projectId);
      runInAction(() => {
        this.allocations.setData(data);
        this.allocations.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.allocations.setError(err?.error || "获取分配记录失败"));
    } finally {
      runInAction(() => this.allocations.setLoading(false));
    }
  }

  async createAllocation(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.createAllocation(workspaceSlug, projectId, body);
    await Promise.all([
      this.fetchAllocations(workspaceSlug, projectId),
      this.fetchMatrix(workspaceSlug, projectId),
    ]);
    return data;
  }

  // ==================== Jenkins ====================
  async fetchJenkinsInstances(workspaceSlug: string, projectId: string) {
    this.jenkinsInstances.setLoading(true);
    try {
      const data = await customApiService.fetchJenkinsInstances(workspaceSlug, projectId);
      runInAction(() => {
        this.jenkinsInstances.setData(data);
        this.jenkinsInstances.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.jenkinsInstances.setError(err?.error || "获取 Jenkins 实例失败"));
    } finally {
      runInAction(() => this.jenkinsInstances.setLoading(false));
    }
  }

  async createJenkinsInstance(workspaceSlug: string, projectId: string, body: any) {
    const data = await customApiService.createJenkinsInstance(workspaceSlug, projectId, body);
    await this.fetchJenkinsInstances(workspaceSlug, projectId);
    return data;
  }

  async fetchJenkinsJobs(workspaceSlug: string, projectId: string, instance: string) {
    this.jenkinsJobs.setLoading(true);
    try {
      const data = await customApiService.fetchJenkinsJobs(workspaceSlug, projectId, instance);
      runInAction(() => {
        this.jenkinsJobs.setData(data);
        this.jenkinsJobs.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.jenkinsJobs.setError(err?.error || "获取流水线失败"));
    } finally {
      runInAction(() => this.jenkinsJobs.setLoading(false));
    }
  }

  async fetchJenkinsLogs(
    workspaceSlug: string,
    projectId: string,
    instance: string,
    name: string,
    build = "lastBuild"
  ) {
    this.jenkinsLogs.setLoading(true);
    try {
      const data = await customApiService.fetchJenkinsLogs(
        workspaceSlug,
        projectId,
        instance,
        name,
        build
      );
      runInAction(() => {
        this.jenkinsLogs.setData(data);
        this.jenkinsLogs.setError(null);
      });
    } catch (err: any) {
      runInAction(() => this.jenkinsLogs.setError(err?.error || "获取日志失败"));
    } finally {
      runInAction(() => this.jenkinsLogs.setLoading(false));
    }
  }

  async triggerJenkinsBuild(workspaceSlug: string, projectId: string, instance: string, name: string) {
    const data = await customApiService.triggerJenkinsBuild(workspaceSlug, projectId, instance, name);
    await this.fetchJenkinsJobs(workspaceSlug, projectId, instance);
    return data;
  }
}
