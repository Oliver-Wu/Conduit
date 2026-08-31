/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试报告摘要（v2 口径）：指标卡 + 环形图 + 分布条形图 + 趋势线 + 失败清单 + PDF/JSON 导出
import { useEffect, useMemo } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
// components
import { DistributionBarChart, ResultPieChart, distributionToRows, type TPieDatum } from "@/components/custom/test/Charts";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";
import { API_BASE_URL } from "@plane/constants";

const RESULT_COLORS: Record<string, string> = {
  passed: "#10b981",
  failed: "#ef4444",
  blocked: "#f59e0b",
  skipped: "#94a3b8",
  na: "#64748b",
};

interface ReportSummaryProps {
  workspaceSlug: string;
  projectId: string;
  planId: string;
}

export const ReportSummary = observer(function ReportSummary({ workspaceSlug, projectId, planId }: ReportSummaryProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const report = custom.testReport.data as any;

  useEffect(() => {
    void custom.fetchTestReport(workspaceSlug, projectId, planId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceSlug, projectId, planId]);

  const pieData: TPieDatum[] = useMemo(() => {
    if (!report) return [];
    return [
      { key: "passed", value: report.passed || 0, label: t("test.pass"), color: RESULT_COLORS.passed },
      { key: "failed", value: report.failed || 0, label: t("test.fail"), color: RESULT_COLORS.failed },
      { key: "blocked", value: report.blocked || 0, label: t("test.blocked"), color: RESULT_COLORS.blocked },
      { key: "skipped", value: report.skipped || 0, label: t("test.skip"), color: RESULT_COLORS.skipped },
      { key: "na", value: report.na || 0, label: t("test.na"), color: RESULT_COLORS.na },
    ];
  }, [report, t]);

  const priorityRows = useMemo(() => distributionToRows(report?.distributions?.by_priority), [report]);
  const typeRows = useMemo(() => distributionToRows(report?.distributions?.by_type), [report]);

  const trendData = useMemo(() => {
    const points = (report?.trend || []).map((p: any) =>
      Object.assign({}, p, {
        label: p.generated_at ? new Date(p.generated_at).toLocaleDateString() : "",
      })
    );
    return points;
  }, [report]);

  if (custom.testReport.isLoading) return <div className="text-sm text-secondary">{t("test.loading")}</div>;
  if (!report) return <div className="text-sm text-secondary">{t("test.noData")}</div>;

  const onExportPdf = async () => {
    const data = await custom.fetchTestReportPdf(workspaceSlug, projectId, planId);
    const url = data?.pdf_url;
    if (!url) return;
    if (url.startsWith("http")) {
      window.open(url, "_blank", "noopener,noreferrer");
    } else {
      window.open(`${API_BASE_URL}/${url.replace(/^\//, "")}`, "_blank", "noopener,noreferrer");
    }
  };

  const metrics: Array<[string, string | number]> = [
    [t("test.passRate"), `${report.pass_rate}%`],
    [t("test.total"), report.total],
    [t("test.executed"), report.executed],
    [t("test.notExecuted"), report.not_executed],
    [t("test.progress"), `${report.progress}%`],
    [t("test.pass"), report.passed],
    [t("test.fail"), report.failed],
    [t("test.blocked"), report.blocked],
    [t("test.skip"), report.skipped],
    [t("test.na"), report.na],
  ];

  return (
    <div>
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">{t("test.reports")}</div>
        {canWrite ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => custom.exportReportJson(report)}
              className="rounded border border-subtle px-3 py-1 text-xs text-foreground hover:bg-surface-1"
            >
              {t("test.exportJson")}
            </button>
            <button
              type="button"
              onClick={onExportPdf}
              className="rounded border border-subtle px-3 py-1 text-xs text-foreground hover:bg-surface-1"
            >
              {t("test.exportPdf")}
            </button>
          </div>
        ) : null}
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

        <div className="mt-5">
          <div className="mb-1 text-xs font-medium text-secondary">{t("test.trend")}</div>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <XAxis dataKey="label" hide />
                <YAxis domain={[0, 100]} fontSize={10} />
                <Tooltip />
                <Line type="monotone" dataKey="pass_rate" name={t("test.passRate")} stroke="#1976d2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-4 text-sm font-semibold text-foreground">{t("test.failedCases")}</div>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-secondary">
        {(report.failed_cases || []).map((fc: any) => (
          <li key={fc.execution_id}>
            {fc.case_title} → {fc.result}{" "}
            {fc.linked_issue_id ? (
              <a
                href={`/${workspaceSlug}/projects/${projectId}/issues/${fc.linked_issue_id}/`}
                className="text-primary-600 underline"
              >
                {t("test.linkedIssueJump")}
              </a>
            ) : null}
          </li>
        ))}
        {!report.failed_cases?.length && <li>{t("test.noData")}</li>}
      </ul>
    </div>
  );
});
