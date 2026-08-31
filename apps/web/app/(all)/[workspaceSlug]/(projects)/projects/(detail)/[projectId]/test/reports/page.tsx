/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试报告视图（v2 口径）：选定计划后的【实时聚合主视图】（ReportSummary，实时拉取
// GET test-plans/{pk}/report/）+「保存快照」生成命名快照 + 折叠「快照历史」。
// 执行看板已拆分到独立的 execution 视图。
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { TestPageHeader, PrimaryActionButton } from "@/components/custom/test/TestPageHeader";
import { ReportSummary } from "@/components/custom/test/ReportSummary";
import { ReportListSection } from "@/components/custom/test/ReportListSection";
import { ReportGenerateWizard } from "@/components/custom/test/ReportGenerateWizard";
import { ReportSnapshotDetail } from "@/components/custom/test/ReportSnapshotDetail";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface TestReportsViewProps {
  workspaceSlug: string;
  projectId: string;
  /** 从计划「看报告」透传的计划 ID，自动选中并展示其实时报告。 */
  initialPlanId?: string;
}

export const TestReportsView = observer(
  ({ workspaceSlug, projectId, initialPlanId }: TestReportsViewProps) => {
    const { t } = useTranslation();
    const custom = useCustom();
    const canWrite = useTestWritePermission(workspaceSlug, projectId);
    const [planId, setPlanId] = useState<string>(initialPlanId || "");
    const [wizardOpen, setWizardOpen] = useState(false);
    const [detailSnapshot, setDetailSnapshot] = useState<any | null>(null);
    const [historyOpen, setHistoryOpen] = useState(false);

    // 主数据：计划列表 + 全部命名快照（快照历史数据源，按 plan 客户端筛选）。
    useEffect(() => {
      void custom.fetchTestPlans(workspaceSlug, projectId);
      void custom.fetchReportSnapshots(workspaceSlug, projectId);
    }, [workspaceSlug, projectId, custom]);

    // 从计划「看报告」/ URL 透传的 planId：自动选中该计划。
    useEffect(() => {
      if (initialPlanId) setPlanId(initialPlanId);
    }, [initialPlanId]);

    const plans = (custom.testPlans.data as any[]) || [];

    // 未显式选中且已有计划时，默认选中第一个计划。
    useEffect(() => {
      if (!planId && plans.length) setPlanId(plans[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [planId, plans]);

    return (
      <div>
        <TestPageHeader
          title={t("test.reports")}
          action={
            canWrite ? (
              <PrimaryActionButton
                onClick={() => setWizardOpen(true)}
                label={t("test.saveSnapshot")}
                disabled={!planId}
                tooltip={t("test.saveSnapshotTooltip")}
              />
            ) : null
          }
        />

        {/* 计划选择：决定实时聚合报告展示哪一个计划 */}
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-semibold text-foreground">{t("test.plans")}</div>
        </div>
        <select
          value={planId}
          onChange={(e) => setPlanId(e.target.value)}
          className="mb-3 min-w-60 rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
        >
          <option value="" disabled>
            {t("test.selectPlan")}
          </option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        {/* 主视图：实时聚合报告（随执行结果实时刷新，无需手动生成） */}
        {planId ? (
          <ReportSummary workspaceSlug={workspaceSlug} projectId={projectId} planId={planId} />
        ) : (
          <div className="text-sm text-secondary">{t("test.selectPlanHint")}</div>
        )}

        {/* 折叠「快照历史」：命名快照列表（生成 / 打开 / 下载 PDF / 删除） */}
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-t-md border border-subtle bg-surface-2 px-4 py-2 text-sm font-semibold text-foreground"
          >
            <span>{t("test.snapshotHistory")}</span>
            <span className="text-secondary">{historyOpen ? "▾" : "▸"}</span>
          </button>
          {historyOpen ? (
            <ReportListSection
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              canWrite={canWrite}
              onOpen={(snapshot) => setDetailSnapshot(snapshot)}
            />
          ) : null}
        </div>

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
  }
);

const Page = ({ params }: { params: { workspaceSlug: string; projectId: string } }) => (
  <TestReportsView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
