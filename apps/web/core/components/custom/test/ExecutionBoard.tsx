/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试执行面板：只展示计划已分配用例（fetchPlanCases），支持批量勾选执行、
// 单例执行+备注、执行历史抽屉、失败一键提单。GUEST 只读（隐藏写操作，保留历史查看）。
import { useEffect, useMemo, useState } from "react";
import { observer } from "mobx-react";
import { Bug, History } from "lucide-react";
import { useTranslation } from "@plane/i18n";
// components
import { ExecutionHistoryDrawer } from "@/components/custom/test/ExecutionHistoryDrawer";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

const RESULT_OPTIONS = ["pass", "fail", "blocked", "skip", "na"];
const RESULT_BADGE: Record<string, string> = {
  pass: "bg-emerald-500/10 text-emerald-600",
  fail: "bg-red-500/10 text-red-600",
  blocked: "bg-amber-500/10 text-amber-600",
  skip: "bg-slate-500/10 text-slate-600",
  na: "bg-slate-500/10 text-slate-600",
};

interface ExecutionBoardProps {
  workspaceSlug: string;
  projectId: string;
  planId: string;
}

export const ExecutionBoard = observer(function ExecutionBoard({ workspaceSlug, projectId, planId }: ExecutionBoardProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<Record<string, string>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [batchResult, setBatchResult] = useState("pass");
  const [historyCaseId, setHistoryCaseId] = useState<string | null>(null);

  const planCases = (custom.planCases.data as any[]) || [];
  const executions = (custom.executions.data as any[]) || [];

  useEffect(() => {
    void custom.fetchPlanCases(workspaceSlug, projectId, planId);
    void custom.fetchExecutions(workspaceSlug, projectId, { plan: planId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceSlug, projectId, planId]);

  // 每用例已选结果默认取最新一次执行结果（改判语义）
  useEffect(() => {
    const latestByCase: Record<string, any> = {};
    for (const e of executions) {
      if (e.case_id && !latestByCase[e.case_id]) latestByCase[e.case_id] = e;
    }
    const next: Record<string, string> = {};
    for (const pc of planCases) {
      next[pc.case_id] = latestByCase[pc.case_id]?.result || "pass";
    }
    setResults((prev) => ({ ...next, ...prev }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId, executions.length, planCases.length]);

  const allChecked = useMemo(
    () => planCases.length > 0 && planCases.every((pc) => checked[pc.case_id]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planCases, checked]
  );

  const toggleAll = () => {
    const next: Record<string, boolean> = {};
    for (const pc of planCases) next[pc.case_id] = !allChecked;
    setChecked(next);
  };

  const toggleOne = (caseId: string) => setChecked((c) => ({ ...c, [caseId]: !c[caseId] }));

  const refresh = () => {
    void custom.refreshAfterExecution?.(workspaceSlug, projectId, planId);
  };

  const onSingleSubmit = async (caseId: string) => {
    const latest = executions.find((e) => e.case_id === caseId);
    if (latest) {
      // 已执行 → 改判
      await custom.updateExecution(workspaceSlug, projectId, planId, latest.id, {
        result: results[caseId] || "pass",
        comment: comments[caseId] || latest.comment || "",
      });
    } else {
      await custom.bulkExecute(workspaceSlug, projectId, planId, [
        { case_id: caseId, result: results[caseId] || "pass", comment: comments[caseId] || "" },
      ]);
    }
    setComments((c) => ({ ...c, [caseId]: "" }));
  };

  const onBatchSubmit = async () => {
    const items = planCases.filter((pc) => checked[pc.case_id]);
    if (!items.length) return;
    await custom.bulkExecute(
      workspaceSlug,
      projectId,
      planId,
      items.map((pc) => ({ case_id: pc.case_id, result: batchResult, comment: comments[pc.case_id] || "" }))
    );
    setChecked({});
  };

  const onRaiseDefect = async (executionId: string) => {
    await custom.raiseDefect(workspaceSlug, projectId, executionId);
    refresh();
  };

  const historyCase = planCases.find((pc) => pc.case_id === historyCaseId);
  const historyExecutions = executions.filter((e) => e.case_id === historyCaseId);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold text-foreground">{t("test.execute")}</div>
        {canWrite ? (
          <div className="flex items-center gap-2">
            <select
              value={batchResult}
              onChange={(e) => setBatchResult(e.target.value)}
              className="rounded border border-subtle bg-surface-1 px-2 py-1 text-xs text-foreground"
            >
              {RESULT_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {t("test.batchResult")}: {t(`test.${r}`)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onBatchSubmit}
              disabled={!planCases.some((pc) => checked[pc.case_id])}
              className="rounded bg-accent-primary px-3 py-1 text-xs text-on-color hover:bg-accent-primary/80 disabled:opacity-50"
            >
              {t("test.submitBatch")} ({planCases.filter((pc) => checked[pc.case_id]).length})
            </button>
          </div>
        ) : null}
      </div>

      {custom.planCases.isLoading ? (
        <div className="mt-2 text-sm text-secondary">{t("test.loading")}</div>
      ) : (
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="border-b border-subtle text-left text-secondary">
              {canWrite ? (
                <th className="w-8 py-2 pr-2">
                  <input type="checkbox" checked={allChecked} onChange={toggleAll} className="accent-primary-500" aria-label={t("test.selectAll")} />
                </th>
              ) : null}
              <th className="py-2 pr-4">{t("test.caseTitle")}</th>
              <th className="py-2 pr-4">{t("test.result")}</th>
              {canWrite ? <th className="py-2 pr-4">{t("test.comment")}</th> : null}
              <th className="py-2 pr-4">{t("test.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {planCases.map((pc: any) => {
              const caseId = pc.case_id;
              const latest = pc.latest_execution;
              return (
                <tr key={pc.id} className="border-b border-subtle">
                  {canWrite ? (
                    <td className="py-2 pr-2">
                      <input
                        type="checkbox"
                        checked={!!checked[caseId]}
                        onChange={() => toggleOne(caseId)}
                        className="accent-primary-500"
                      />
                    </td>
                  ) : null}
                  <td className="py-2 pr-4">
                    <div className="text-foreground">{pc.case?.title || "-"}</div>
                    {latest ? (
                      <span className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-xs ${RESULT_BADGE[latest.result] || ""}`}>
                        {t(`test.${latest.result}`)}
                        {latest.linked_issue_id ? ` · #${String(latest.linked_issue_id).slice(0, 8)}` : ""}
                      </span>
                    ) : (
                      <span className="mt-0.5 inline-block text-xs text-tertiary">{t("test.noExecution")}</span>
                    )}
                  </td>
                  {canWrite ? (
                    <td className="py-2 pr-4">
                      <select
                        value={results[caseId] || "pass"}
                        onChange={(e) => setResults((r) => ({ ...r, [caseId]: e.target.value }))}
                        className="rounded border border-subtle bg-surface-1 px-2 py-1 text-sm text-foreground"
                      >
                        {RESULT_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {t(`test.${r}`)}
                          </option>
                        ))}
                      </select>
                    </td>
                  ) : (
                    <td className="py-2 pr-4 text-secondary">{latest ? t(`test.${latest.result}`) : "-"}</td>
                  )}
                  {canWrite ? (
                    <td className="py-2 pr-4">
                      <input
                        value={comments[caseId] || ""}
                        onChange={(e) => setComments((c) => ({ ...c, [caseId]: e.target.value }))}
                        placeholder={t("test.commentPlaceholder")}
                        className="w-40 rounded border border-subtle bg-surface-1 px-2 py-1 text-sm text-foreground"
                      />
                    </td>
                  ) : null}
                  <td className="py-2">
                    <div className="flex items-center gap-1">
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => onSingleSubmit(caseId)}
                          className="rounded bg-accent-primary px-2 py-1 text-xs text-on-color hover:bg-accent-primary/80"
                        >
                          {t("test.submit")}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setHistoryCaseId(caseId)}
                        className="rounded border border-subtle p-1 text-tertiary hover:text-foreground"
                        aria-label={t("test.history")}
                      >
                        <History size={14} />
                      </button>
                      {canWrite &&
                      latest &&
                      (latest.result === "fail" || latest.result === "blocked") &&
                      !latest.linked_issue_id ? (
                        <button
                          type="button"
                          onClick={() => onRaiseDefect(latest.execution_id)}
                          className="rounded border border-red-500/30 p-1 text-red-600 hover:bg-red-500/10"
                          aria-label={t("test.raiseDefect")}
                        >
                          <Bug size={14} />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!planCases.length && (
              <tr>
                <td colSpan={canWrite ? 5 : 3} className="py-4 text-center text-secondary">
                  {t("test.notAssigned")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      <ExecutionHistoryDrawer
        open={!!historyCaseId}
        caseTitle={historyCase?.case?.title || ""}
        executions={historyExecutions}
        onClose={() => setHistoryCaseId(null)}
      />
    </div>
  );
});
