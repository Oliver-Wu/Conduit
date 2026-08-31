/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 用例选择器：从用例库多选用例 → 批量分配进计划（幂等，已分配标记）
import { useEffect, useMemo, useState } from "react";
import { observer } from "mobx-react";
import { X } from "lucide-react";
import { useTranslation } from "@plane/i18n";
// components
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface TestCaseSelectorProps {
  open: boolean;
  planId: string | null;
  workspaceSlug: string;
  projectId: string;
  onClose: () => void;
}

export const TestCaseSelector = observer(function TestCaseSelector({ open, planId, workspaceSlug, projectId, onClose }: TestCaseSelectorProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setQ("");
      setSelected([]);
      void custom.fetchTestCases(workspaceSlug, projectId);
    }
  }, [open, workspaceSlug, projectId, custom]);

  const allCases = (custom.testCases.data as any[]) || [];
  const assignedIds = useMemo(() => {
    const set = new Set<string>();
    for (const pc of (custom.planCases.data as any[]) || []) set.add(pc.case_id);
    return set;
  }, [custom.planCases.data]);

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    if (!kw) return allCases;
    return allCases.filter((c) => c.title?.toLowerCase().includes(kw));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allCases, q]);

  if (!open) return null;
  // GUEST 只读：分配属于写操作，直接不渲染选择器
  if (!canWrite) return null;

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const onAssign = async () => {
    if (!planId || !selected.length) return;
    setSubmitting(true);
    try {
      await custom.assignCases(workspaceSlug, projectId, planId, selected);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/20" onClick={onClose}>
      <div className="flex h-[520px] w-[560px] flex-col overflow-hidden rounded-md bg-surface-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-subtle p-4">
          <div className="text-base font-semibold text-foreground">{t("test.assignCases")}</div>
          <button type="button" className="text-secondary hover:text-foreground" onClick={onClose} aria-label={t("test.close")}>
            <X size={18} />
          </button>
        </div>

        <div className="border-b border-subtle p-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("test.searchPlaceholder")}
            className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {custom.testCases.isLoading ? (
            <div className="text-sm text-secondary">{t("test.loading")}</div>
          ) : (
            <div className="space-y-1">
              {filtered.map((c: any) => {
                const isAssigned = assignedIds.has(c.id);
                const isSelected = selected.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center gap-2 rounded border border-subtle px-3 py-2 text-sm ${
                      isAssigned ? "bg-surface-1 opacity-60" : "bg-surface-1 hover:bg-surface-2"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected || isAssigned}
                      disabled={isAssigned}
                      onChange={() => toggle(c.id)}
                      className="accent-primary-500"
                    />
                    <span className="min-w-0 flex-1 truncate text-foreground">{c.title}</span>
                    <span className="text-xs text-secondary">{c.priority}</span>
                    <span className="text-xs text-secondary">{c.case_type}</span>
                  </label>
                );
              })}
              {!filtered.length && <div className="text-sm text-secondary">{t("test.noData")}</div>}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-subtle p-4">
          <div className="text-xs text-secondary">{t("test.caseSelected", { count: selected.length })}</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
            >
              {t("test.cancel")}
            </button>
            <button
              type="button"
              onClick={onAssign}
              disabled={submitting || !selected.length}
              className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80 disabled:opacity-50"
            >
              {submitting ? t("test.loading") : t("test.save")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
