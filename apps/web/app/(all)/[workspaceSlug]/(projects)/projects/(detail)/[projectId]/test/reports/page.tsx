/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试报告视图（v2.1：报告列表区置顶 + 生成报告向导 + 快照详情；保留摘要/执行/覆盖度）。
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { TestPageHeader, PrimaryActionButton } from "@/components/custom/test/TestPageHeader";
import { ReportListSection } from "@/components/custom/test/ReportListSection";
import { ReportGenerateWizard } from "@/components/custom/test/ReportGenerateWizard";
import { ReportSnapshotDetail } from "@/components/custom/test/ReportSnapshotDetail";
import { ReportSummary } from "@/components/custom/test/ReportSummary";
import { ExecutionBoard } from "@/components/custom/test/ExecutionBoard";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface TestReportsViewProps {
  workspaceSlug: string;
  projectId: string;
}

export const TestReportsView = observer(({ workspaceSlug, projectId }: TestReportsViewProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const [planId, setPlanId] = useState<string>("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [detailSnapshot, setDetailSnapshot] = useState<any | null>(null);

  useEffect(() => {
    void custom.fetchTestPlans(workspaceSlug, projectId);
    void custom.fetchReportSnapshots(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  // 选中计划后拉取覆盖度（P1）
  useEffect(() => {
    if (planId) void custom.fetchCoverage(workspaceSlug, projectId, planId);
  }, [planId, workspaceSlug, projectId, custom]);

  const plans = (custom.testPlans.data as any[]) || [];
  const coverage = (custom.coverage.data as any[]) || [];

  return (
    <div>
      <TestPageHeader
        title={t("test.reports")}
        action={
          canWrite ? (
            <PrimaryActionButton
              onClick={() => setWizardOpen(true)}
              label={t("test.generateReport")}
              disabled={plans.length === 0}
              tooltip={t("test.generateReportTooltip")}
            />
          ) : null
        }
      />

      {/* ① 报告列表区（置顶） */}
      <div className="mb-5">
        <ReportListSection
          workspaceSlug={workspaceSlug}
          projectId={projectId}
          canWrite={canWrite}
          onOpen={(snapshot) => setDetailSnapshot(snapshot)}
        />
      </div>

      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">{t("test.plans")}</div>
        {planId ? (
          <button
            type="button"
            onClick={() => {
              void custom.fetchTestReport(workspaceSlug, projectId, planId);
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
          {coverage.length ? (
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
                  {coverage.map((c) => (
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

      <ReportGenerateWizard
        open={wizardOpen}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        plans={plans}
        defaultPlanId={planId || plans[0]?.id}
        onClose={() => setWizardOpen(false)}
        onGenerated={() => setDetailSnapshot(null)}
      />

      <ReportSnapshotDetail
        open={!!detailSnapshot}
        snapshot={detailSnapshot}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        snapshots={custom.reportSnapshots.data as any[]}
        onClose={() => setDetailSnapshot(null)}
      />
    </div>
  );
});

const Page = ({ params }: { params: { workspaceSlug: string; projectId: string } }) => (
  <TestReportsView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
