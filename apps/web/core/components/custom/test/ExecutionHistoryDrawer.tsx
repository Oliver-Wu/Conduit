/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 单用例执行历史抽屉：按 case 展示多次执行记录（执行人/结果/备注/时间）
import { X } from "lucide-react";
import { useTranslation } from "@plane/i18n";

const RESULT_BADGE: Record<string, string> = {
  pass: "bg-emerald-500/10 text-emerald-600",
  fail: "bg-red-500/10 text-red-600",
  blocked: "bg-amber-500/10 text-amber-600",
  skip: "bg-slate-500/10 text-slate-600",
  na: "bg-slate-500/10 text-slate-600",
};

interface ExecutionHistoryDrawerProps {
  open: boolean;
  caseTitle: string;
  executions: any[];
  onClose: () => void;
}

export const ExecutionHistoryDrawer = ({ open, caseTitle, executions, onClose }: ExecutionHistoryDrawerProps) => {
  const { t } = useTranslation();
  if (!open) return null;
  const sorted = [...executions].toSorted(
    (a, b) => new Date(b.executed_at || b.created_at || 0).getTime() - new Date(a.executed_at || a.created_at || 0).getTime()
  );
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/20" onClick={onClose}>
      <div className="flex h-full w-[440px] flex-col overflow-hidden bg-surface-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-subtle p-4">
          <div className="min-w-0">
            <div className="text-base font-semibold text-foreground">{t("test.executionHistory")}</div>
            <div className="truncate text-xs text-secondary">{caseTitle}</div>
          </div>
          <button type="button" className="text-secondary hover:text-foreground" onClick={onClose} aria-label={t("test.close")}>
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {sorted.map((e: any) => (
            <div key={e.id} className="rounded border border-subtle bg-surface-1 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className={`rounded px-2 py-0.5 text-xs ${RESULT_BADGE[e.result] || ""}`}>
                  {t(`test.${e.result}`)}
                </span>
                <span className="text-xs text-tertiary">
                  {e.executed_at ? new Date(e.executed_at).toLocaleString() : "-"}
                </span>
              </div>
              {e.comment ? <div className="mt-2 text-xs text-secondary">{e.comment}</div> : null}
              {e.linked_issue_id ? (
                <div className="mt-1 text-xs text-primary-600">
                  {t("test.linkedIssue")}: {e.linked_issue_id}
                </div>
              ) : null}
            </div>
          ))}
          {!sorted.length && <div className="text-sm text-secondary">{t("test.noData")}</div>}
        </div>
      </div>
    </div>
  );
};
