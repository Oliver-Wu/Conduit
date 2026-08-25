/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
// 自研模块（测试 / 资源 / Jenkins）统一 API 客户端。
// 所有端点挂在 /api/v1/workspaces/{slug}/projects/{projectId}/ 命名空间下，
// 与后端 apps/api/plane/api/urls/{testmanagement,resource,integrations}.py 一致。
import { API_BASE_URL } from "@plane/constants";
// services
import { APIService } from "@/services/api.service";

export class CustomApiService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  private projectPath(workspaceSlug: string, projectId: string, sub: string): string {
    return `/api/v1/workspaces/${workspaceSlug}/projects/${projectId}/${sub}`;
  }

  // -------------------- 测试计划 --------------------
  async fetchTestPlans(workspaceSlug: string, projectId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "test-plans/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async createTestPlan(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(this.projectPath(workspaceSlug, projectId, "test-plans/"), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async updateTestPlan(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    body: any
  ): Promise<any> {
    return this.patch(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/`), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async deleteTestPlan(workspaceSlug: string, projectId: string, planId: string): Promise<any> {
    return this.delete(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchTestPlanDetail(workspaceSlug: string, projectId: string, planId: string): Promise<any> {
    return this.get(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  // -------------------- 计划-用例分配 --------------------
  async fetchPlanCases(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    params: Record<string, string> = {}
  ): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/cases/`), { params })
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async assignCases(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    caseIds: string[],
    assignedTo?: string
  ): Promise<any[]> {
    return this.post(
      this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/cases/`),
      { case_ids: caseIds, assigned_to: assignedTo || null }
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async updatePlanCase(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    casePk: string,
    body: any
  ): Promise<any> {
    return this.patch(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/cases/${casePk}/`), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async removePlanCase(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    casePk: string
  ): Promise<any> {
    return this.delete(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/cases/${casePk}/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  // -------------------- 用例 / 目录 --------------------
  async fetchTestCases(
    workspaceSlug: string,
    projectId: string,
    params: Record<string, string> = {}
  ): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "test-cases/"), { params })
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async createTestCase(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(this.projectPath(workspaceSlug, projectId, "test-cases/"), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async updateTestCase(
    workspaceSlug: string,
    projectId: string,
    caseId: string,
    body: any
  ): Promise<any> {
    return this.patch(this.projectPath(workspaceSlug, projectId, `test-cases/${caseId}/`), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async deleteTestCase(workspaceSlug: string, projectId: string, caseId: string): Promise<any> {
    return this.delete(this.projectPath(workspaceSlug, projectId, `test-cases/${caseId}/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchTestSuites(workspaceSlug: string, projectId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "test-suites/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  // -------------------- 执行 / 提单 --------------------
  async createExecution(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    body: any
  ): Promise<any> {
    return this.post(
      this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/executions/`),
      body
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 批量执行：POST {executions: [{case_id, result, comment?}]}，后端自动落报告快照。 */
  async bulkExecute(
    workspaceSlug: string,
    projectId: string,
    planId: string,
    executions: Array<{ case_id: string; result: string; comment?: string }>
  ): Promise<any[]> {
    return this.post(
      this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/executions/`),
      { executions }
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 执行历史（可按 plan/case_id/executed_by/result 过滤）。 */
  async fetchTestExecutions(
    workspaceSlug: string,
    projectId: string,
    params: Record<string, string> = {}
  ): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "test-executions/"), { params })
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 改判执行结果（executed_at 不随改判变化）。 */
  async updateTestExecution(
    workspaceSlug: string,
    projectId: string,
    executionId: string,
    body: any
  ): Promise<any> {
    return this.patch(
      this.projectPath(workspaceSlug, projectId, `test-executions/${executionId}/`),
      body
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async raiseDefect(workspaceSlug: string, projectId: string, executionId: string): Promise<any> {
    return this.post(
      this.projectPath(workspaceSlug, projectId, `test-executions/${executionId}/raise-defect/`)
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  // -------------------- 报告 --------------------
  async fetchTestReport(workspaceSlug: string, projectId: string, planId: string): Promise<any> {
    return this.get(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/report/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchTestReportPdf(workspaceSlug: string, projectId: string, planId: string): Promise<any> {
    return this.get(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/report/pdf/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 报告快照历史（趋势数据源）：?plan= 过滤。 */
  async fetchTestReports(
    workspaceSlug: string,
    projectId: string,
    planId?: string
  ): Promise<any[]> {
    const params = planId ? { plan: planId } : {};
    return this.get(this.projectPath(workspaceSlug, projectId, "test-reports/"), { params })
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 手动生成命名快照（B-02）：POST test-reports/，body 见架构 §3.1。 */
  async generateTestReport(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(this.projectPath(workspaceSlug, projectId, "test-reports/"), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 报告快照详情（GET test-reports/{pk}/）。 */
  async fetchTestReportDetail(workspaceSlug: string, projectId: string, reportId: string): Promise<any> {
    return this.get(this.projectPath(workspaceSlug, projectId, `test-reports/${reportId}/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 物理删除报告快照（B-03，DELETE test-reports/{pk}/）。 */
  async deleteTestReport(workspaceSlug: string, projectId: string, reportId: string): Promise<any> {
    return this.delete(this.projectPath(workspaceSlug, projectId, `test-reports/${reportId}/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  /** 计划覆盖度（按 module 聚合，P1）。 */
  async fetchCoverage(workspaceSlug: string, projectId: string, planId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, `test-plans/${planId}/coverage/`))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  // -------------------- 资源：技能 / 产能 / 矩阵 --------------------
  async fetchSkillTags(workspaceSlug: string, projectId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "resources/skill-tags/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async createSkillTag(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(this.projectPath(workspaceSlug, projectId, "resources/skill-tags/"), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchMemberSkills(workspaceSlug: string, projectId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "resources/members/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async createMemberSkill(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(this.projectPath(workspaceSlug, projectId, "resources/members/"), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchCapacity(workspaceSlug: string, projectId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "resources/capacity/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async createCapacity(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(this.projectPath(workspaceSlug, projectId, "resources/capacity/"), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchMatrix(workspaceSlug: string, projectId: string): Promise<any> {
    return this.get(this.projectPath(workspaceSlug, projectId, "resources/matrix/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchAllocations(workspaceSlug: string, projectId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "resources/allocations/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async createAllocation(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(this.projectPath(workspaceSlug, projectId, "resources/allocations/"), body)
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  // -------------------- Jenkins --------------------
  async fetchJenkinsInstances(workspaceSlug: string, projectId: string): Promise<any[]> {
    return this.get(this.projectPath(workspaceSlug, projectId, "integrations/jenkins/instances/"))
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async createJenkinsInstance(workspaceSlug: string, projectId: string, body: any): Promise<any> {
    return this.post(
      this.projectPath(workspaceSlug, projectId, "integrations/jenkins/instances/"),
      body
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchJenkinsJobs(
    workspaceSlug: string,
    projectId: string,
    instance: string
  ): Promise<any[]> {
    return this.get(
      this.projectPath(workspaceSlug, projectId, `integrations/jenkins/jobs/?instance=${instance}`)
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async fetchJenkinsLogs(
    workspaceSlug: string,
    projectId: string,
    instance: string,
    name: string,
    build = "lastBuild"
  ): Promise<any> {
    return this.get(
      this.projectPath(
        workspaceSlug,
        projectId,
        `integrations/jenkins/jobs/${name}/logs/?instance=${instance}&build=${build}`
      )
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }

  async triggerJenkinsBuild(
    workspaceSlug: string,
    projectId: string,
    instance: string,
    name: string
  ): Promise<any> {
    return this.post(
      this.projectPath(
        workspaceSlug,
        projectId,
        `integrations/jenkins/jobs/${name}/build/?instance=${instance}`
      ),
      {}
    )
      .then((res) => res?.data)
      .catch((err) => {
        throw err?.response?.data;
      });
  }
}

export const customApiService = new CustomApiService();
