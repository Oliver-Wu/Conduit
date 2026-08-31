/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 执行看板视图：计划选择 + 报告摘要（实时结果/覆盖度/分布/趋势）+ 用例执行面板。
// 「去执行」从计划详情抽屉深链进入（?tab=execute&planId=），自动选中该计划。
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { TestPageHeader } from "@/components/custom/test/TestPageHeader";
import { ReportSummary } from "@/components/custom/test/ReportSummary";
import { ExecutionBoard } from "@/components/custom/test/ExecutionBoard";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface TestExecuteViewProps {
  workspaceSlug: string;
  projectId: string;
  initialPlanId?: string;
}

export const TestExecuteView = observer(({ workspaceSlug, projectId, initialPlanId }: TestExecuteViewProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const [planId, setPlanId] = useState<string>(initialPlanId || "");

  // 从计划「去执行」透传的 planId：自动选中该计划。
  useEffect(() => {
    if (initialPlanId) setPlanId(initialPlanId);
  }, [initialPlanId]);

  useEffect(() => {
    void custom.fetchTestPlans(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  // 选中计划后拉取覆盖度（P1）
  useEffect(() => {
    if (planId) {
      void custom.fetchCoverage(workspaceSlug, projectId, planId);
    }
  }, [planId, workspaceSlug, projectId, custom]);

  const plans = (custom.testPlans.data as any[]) || [];
  const coverageData = (custom.coverage.data as any[]) || [];

  return (
    <div>
      <TestPageHeader title={t("test.executeBoard")} />

      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">{t("test.plans")}</div>
        {planId ? (
          <button
            type="button"
            onClick={() => {
              void custom.fetchPlanCases(workspaceSlug, projectId, planId);
              void custom.fetchExecutions(workspaceSlug, projectId, { plan: planId });
              void custom.fetchCoverage(workspaceSlug, projectId, planId);
            }}
            className="inline-flex items-center gap-1 rounded border border-subtle px-3 py-1 text-xs text-foreground hover:bg-surface-1"
          >
            {t("test.refresh")}
          </button>
        ) : null}
      </div>
      <select
        value={planId}
        onChange={(e) => setPlanId(e.target.value)}
        className="mb-3 min-w-60 rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
      >
        <option value="" disabled>
          {t("test.plans")}
        </option>
        {plans.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {planId ? (
        <div className="space-y-4">
          <ReportSummary workspaceSlug={workspaceSlug} projectId={projectId} planId={planId} />
          <ExecutionBoard workspaceSlug={workspaceSlug} projectId={projectId} planId={planId} />
          {coverageData.length ? (
            <div className="rounded-md border border-subtle bg-surface-2 p-4">
              <div className="mb-2 text-sm font-semibold text-foreground">{t("test.coverage")}</div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-subtle text-left text-secondary">
                    <th className="py-1.5 pr-4">{t("test.module")}</th>
                    <th className="py-1.5 pr-4">{t("test.total")}</th>
                    <th className="py-1.5 pr-4">{t("test.executed")}</th>
                    <th className="py-1.5">{t("test.passRate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {coverageData.map((c) => (
                    <tr key={c.module_id || "none"} className="border-b border-subtle">
                      <td className="py-1.5 pr-4 text-foreground">{c.module_name}</td>
                      <td className="py-1.5 pr-4 text-secondary">{c.total}</td>
                      <td className="py-1.5 pr-4 text-secondary">{c.executed}</td>
                      <td className="py-1.5 text-secondary">{c.pass_rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="text-sm text-secondary">{t("test.noData")}</div>
      )}
    </div>
  );
});

const Page = ({ params }: { params: { workspaceSlug: string; projectId: string } }) => (
  <TestExecuteView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
