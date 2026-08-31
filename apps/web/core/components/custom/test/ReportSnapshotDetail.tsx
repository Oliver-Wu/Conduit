/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 报告快照详情（数据源 = 快照对象，非实时聚合）；复用 Charts 渲染 + 标注生成时间/生成人。
import { useTranslation } from "@plane/i18n";
import { API_BASE_URL } from "@plane/constants";
// components
import { DistributionBarChart, ResultPieChart, distributionToRows, type TPieDatum } from "@/components/custom/test/Charts";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

const RESULT_COLORS: Record<string, string> = {
  passed: "#10b981",
  failed: "#ef4444",
  blocked: "#f59e0b",
  skipped: "#94a3b8",
  na: "#64748b",
};

interface ReportSnapshotDetailProps {
  open: boolean;
  snapshot: any;
  workspaceSlug: string;
  projectId: string;
  /** 同项目全部快照（用于详情趋势线）。 */
  snapshots?: any[];
  onClose: () => void;
}

export const ReportSnapshotDetail = ({
  open,
  snapshot,
  workspaceSlug,
  projectId,
  _snapshots = [],
  onClose,
}: ReportSnapshotDetailProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);

  if (!open || !snapshot) return null;

  const passed = snapshot.passed ?? 0;
  const failed = snapshot.failed ?? 0;
  const blocked = snapshot.blocked ?? 0;
  const skipped = snapshot.skipped ?? 0;
  const na = snapshot.na ?? 0;
  const total = snapshot.total ?? 0;
  const executed = passed + failed + blocked + skipped + na;
  const progress = total ? Math.round((executed / total) * 1000) / 10 : 0;
  const notExecuted = total - executed;

  const pieData: TPieDatum[] = [
    { key: "passed", value: passed, label: t("test.pass"), color: RESULT_COLORS.passed },
    { key: "failed", value: failed, label: t("test.fail"), color: RESULT_COLORS.failed },
    { key: "blocked", value: blocked, label: t("test.blocked"), color: RESULT_COLORS.blocked },
    { key: "skipped", value: skipped, label: t("test.skip"), color: RESULT_COLORS.skipped },
    { key: "na", value: na, label: t("test.na"), color: RESULT_COLORS.na },
  ];
  const priorityRows = distributionToRows(snapshot?.distributions?.by_priority);
  const typeRows = distributionToRows(snapshot?.distributions?.by_type);

  const time = snapshot.generated_at ? new Date(snapshot.generated_at).toLocaleString() : "—";
  const user = snapshot.generated_by_email || "-";

  const openPdf = () => {
    const url = snapshot?.pdf_url;
    if (!url) return;
    if (url.startsWith("http")) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.open(`${API_BASE_URL}/${url.replace(/^\//, "")}`, "_blank", "noopener,noreferrer");
    }
  };

  const metrics: Array<[string, string | number]> = [
    [t("test.passRate"), `${snapshot.pass_rate ?? 0}%`],
    [t("test.total"), total],
    [t("test.executed"), executed],
    [t("test.notExecuted"), notExecuted],
    [t("test.progress"), `${progress}%`],
    [t("test.pass"), passed],
    [t("test.fail"), failed],
    [t("test.blocked"), blocked],
    [t("test.skip"), skipped],
    [t("test.na"), na],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={onClose}>
      <div
        className="max-h-[85vh] w-[560px] overflow-y-auto rounded-md bg-surface-2 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="text-base font-semibold text-foreground">
            {snapshot.display_name || snapshot.name || t("test.reports")}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
          >
            {t("test.close")}
          </button>
        </div>
        <div className="mt-1 rounded bg-surface-1 px-3 py-1.5 text-xs text-secondary">
          {t("test.snapshotBanner", { time, user })}
        </div>

        <div className="mt-3 rounded-md border border-subtle bg-surface-2 p-4">
          <div className="flex flex-wrap gap-6">
            {metrics.map(([label, value]) => (
              <div key={String(label)}>
                <div className="text-xs text-secondary">{label}</div>
                <div className="text-lg font-semibold text-foreground">{value}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <div className="mb-1 text-xs font-medium text-secondary">{t("test.distribution")}</div>
              <ResultPieChart data={pieData} />
            </div>
            <div>
              <div className="mb-1 text-xs font-medium text-secondary">{t("test.byPriority")}</div>
              <DistributionBarChart data={priorityRows} />
            </div>
            <div>
              <div className="mb-1 text-xs font-medium text-secondary">{t("test.byType")}</div>
              <DistributionBarChart data={typeRows} />
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          {snapshot.pdf_url ? (
            <button
              type="button"
              onClick={openPdf}
              className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
            >
              {t("test.downloadPdf")}
            </button>
          ) : (
            <span title={t("test.pdfNotAvailable")} className="inline-flex">
              <button
                type="button"
                disabled
                className="cursor-not-allowed rounded border border-subtle px-3 py-1.5 text-xs text-tertiary opacity-60"
              >
                {t("test.downloadPdf")}
              </button>
            </span>
          )}
          {canWrite ? (
            <button
              type="button"
              onClick={() => custom.exportReportJson(snapshot)}
              className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
            >
              {t("test.exportJson")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
