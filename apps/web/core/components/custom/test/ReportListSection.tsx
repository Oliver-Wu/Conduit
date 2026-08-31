/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 报告列表区（历史快照，置顶）：计划筛选 + 表格（名称/计划/生成时间/生成人/通过率+迷你趋势/操作）。
import { useMemo, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
import { TOAST_TYPE, setToast } from "@plane/propel/toast";
import { API_BASE_URL } from "@plane/constants";
// components
import { MiniTrendSparkline } from "@/components/custom/test/MiniTrendSparkline";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface ReportListSectionProps {
  workspaceSlug: string;
  projectId: string;
  /** 是否可写（ADMIN/MEMBER）；决定删除按钮是否渲染、PDF 下载是否可用。 */
  canWrite: boolean;
  /** 点击「打开」回调（渲染快照详情）。 */
  onOpen: (snapshot: any) => void;
}

export const ReportListSection = observer(function ReportListSection({
  workspaceSlug,
  projectId,
  canWrite,
  onOpen,
}: ReportListSectionProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const [planFilter, setPlanFilter] = useState<string>("");

  const plans = (custom.testPlans.data as any[]) || [];
  const snapshots = (custom.reportSnapshots.data as any[]) || [];
  const loading = custom.reportSnapshots.isLoading;

  // 按 plan 聚合最近 N 条 pass_rate，供迷你趋势线（客户端聚合，零新增接口）。
  const trendByPlan = useMemo(() => {
    const map: Record<string, Array<{ pass_rate: number }>> = {};
    snapshots
      .filter((s) => s.plan)
      .toSorted((a, b) => (a.generated_at || "").localeCompare(b.generated_at || ""))
      .forEach((s) => {
        if (!map[s.plan]) map[s.plan] = [];
        map[s.plan].push({ pass_rate: s.pass_rate ?? 0 });
      });
    return map;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshots]);

  const filtered = useMemo(
    () => (planFilter ? snapshots.filter((s) => s.plan === planFilter) : snapshots),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshots, planFilter]
  );

  const openPdf = (snapshot: any) => {
    const url = snapshot?.pdf_url;
    if (!url) return;
    if (url.startsWith("http")) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.open(`${API_BASE_URL}/${url.replace(/^\//, "")}`, "_blank", "noopener,noreferrer");
    }
  };

  const onDelete = async (snapshot: any) => {
    if (!window.confirm(t("test.deleteReportConfirm"))) return;
    try {
      await custom.deleteReport(workspaceSlug, projectId, snapshot.id);
      setToast({ type: TOAST_TYPE.SUCCESS, title: t("test.delete") + " ✓" });
    } catch (err: any) {
      setToast({
        type: TOAST_TYPE.ERROR,
        title: err?.message || t("test.delete"),
      });
    }
  };

  return (
    <div className="rounded-md border border-subtle bg-surface-2 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">{t("test.reportList")}</div>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="min-w-44 rounded border border-subtle bg-surface-1 px-2 py-1 text-xs text-foreground"
        >
          <option value="">{t("test.filterAllPlans")}</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="text-sm text-secondary">{t("test.loading")}</div>
      ) : filtered.length === 0 ? (
        <div className="text-sm text-secondary">
          {t("test.noReports")}
          <div className="mt-1 text-xs text-tertiary">{t("test.noReportsGuide")}</div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-subtle text-left text-secondary">
                <th className="py-1.5 pr-4">{t("test.reportName")}</th>
                <th className="py-1.5 pr-4">{t("test.plans")}</th>
                <th className="py-1.5 pr-4">{t("test.generatedTime")}</th>
                <th className="py-1.5 pr-4">{t("test.generatedBy")}</th>
                <th className="py-1.5 pr-4">{t("test.passRate")}</th>
                <th className="py-1.5">{t("test.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b border-subtle">
                  <td className="py-2 pr-4 text-foreground">
                    <button
                      type="button"
                      onClick={() => onOpen(s)}
                      className="text-left text-primary-600 hover:underline"
                    >
                      {s.display_name || s.name || "—"}
                    </button>
                  </td>
                  <td className="py-2 pr-4 text-secondary">{s.plan_name || "—"}</td>
                  <td className="py-2 pr-4 text-secondary">
                    {s.generated_at ? new Date(s.generated_at).toLocaleString() : "—"}
                  </td>
                  <td className="py-2 pr-4 text-secondary">{s.generated_by_email || "-"}</td>
                  <td className="py-2 pr-4 text-secondary">
                    <div className="flex items-center gap-2">
                      <span>{s.pass_rate ?? 0}%</span>
                      <MiniTrendSparkline points={trendByPlan[s.plan] || []} />
                    </div>
                  </td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpen(s)}
                        className="rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
                      >
                        {t("test.open")}
                      </button>
                      {s.pdf_url ? (
                        <button
                          type="button"
                          onClick={() => openPdf(s)}
                          className="rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
                        >
                          {t("test.downloadPdf")}
                        </button>
                      ) : (
                        <span title={t("test.pdfNotAvailable")} className="inline-flex">
                          <button
                            type="button"
                            disabled
                            className="cursor-not-allowed rounded border border-subtle px-2 py-1 text-xs text-tertiary opacity-60"
                          >
                            {t("test.downloadPdf")}
                          </button>
                        </span>
                      )}
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => onDelete(s)}
                          className="rounded border border-subtle px-2 py-1 text-xs text-red-500 hover:bg-surface-1"
                        >
                          {t("test.delete")}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
});
