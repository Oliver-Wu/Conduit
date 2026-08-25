/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 用例库筛选条：q 搜索 + 类型/优先级/标签/目录 + 归档开关
import { useEffect } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

const CASE_TYPES = ["功能", "接口", "性能", "UI"];
const PRIORITIES = ["P0", "P1", "P2", "P3"];

export interface TCaseFilter {
  q: string;
  case_type: string;
  priority: string;
  label: string;
  folder: string;
  archived: string;
}

interface CaseFilterBarProps {
  workspaceSlug: string;
  projectId: string;
  filters: TCaseFilter;
  onChange: (filters: TCaseFilter) => void;
}

export const CaseFilterBar = observer(function CaseFilterBar({ workspaceSlug, projectId, filters, onChange }: CaseFilterBarProps) {
  const { t } = useTranslation();
  const custom = useCustom();

  useEffect(() => {
    void custom.fetchTestSuites(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  const set = (patch: Partial<TCaseFilter>) => onChange({ ...filters, ...patch });
  const folders = (custom.testSuites.data as any[]) || [];

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <input
        value={filters.q}
        onChange={(e) => set({ q: e.target.value })}
        placeholder={t("test.searchPlaceholder")}
        className="min-w-52 rounded border border-subtle bg-surface-1 px-3 py-1.5 text-sm text-foreground"
      />
      <select
        value={filters.case_type}
        onChange={(e) => set({ case_type: e.target.value })}
        className="rounded border border-subtle bg-surface-1 px-2 py-1.5 text-sm text-foreground"
      >
        <option value="">{t("test.caseType")}: {t("test.all")}</option>
        {CASE_TYPES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <select
        value={filters.priority}
        onChange={(e) => set({ priority: e.target.value })}
        className="rounded border border-subtle bg-surface-1 px-2 py-1.5 text-sm text-foreground"
      >
        <option value="">{t("test.priority")}: {t("test.all")}</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <input
        value={filters.label}
        onChange={(e) => set({ label: e.target.value })}
        placeholder={t("test.label")}
        className="min-w-28 rounded border border-subtle bg-surface-1 px-3 py-1.5 text-sm text-foreground"
      />
      <select
        value={filters.folder}
        onChange={(e) => set({ folder: e.target.value })}
        className="rounded border border-subtle bg-surface-1 px-2 py-1.5 text-sm text-foreground"
      >
        <option value="">{t("test.folder")}: {t("test.all")}</option>
        {folders.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <select
        value={filters.archived}
        onChange={(e) => set({ archived: e.target.value })}
        className="rounded border border-subtle bg-surface-1 px-2 py-1.5 text-sm text-foreground"
      >
        <option value="false">{t("test.archived")}: {t("test.all")}</option>
        <option value="true">{t("test.archived")}</option>
      </select>
    </div>
  );
});
