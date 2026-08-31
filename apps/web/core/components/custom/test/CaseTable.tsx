/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 用例表格：标题/类型/优先级/标签/模块 + 操作列（详情/编辑/删除）
import { Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "@plane/i18n";

interface CaseTableProps {
  cases: any[];
  canWrite?: boolean;
  onRowClick: (caseObj: any) => void;
  onEdit: (caseObj: any) => void;
  onDelete: (caseObj: any) => void;
}

export const CaseTable = ({ cases, canWrite = true, onRowClick, onEdit, onDelete }: CaseTableProps) => {
  const { t } = useTranslation();
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-subtle text-left text-secondary">
          <th className="py-2 pr-4">{t("test.caseTitle")}</th>
          <th className="py-2 pr-4">{t("test.caseType")}</th>
          <th className="py-2 pr-4">{t("test.priority")}</th>
          <th className="py-2 pr-4">{t("test.label")}</th>
          <th className="py-2 pr-4">{t("test.module")}</th>
          {canWrite ? <th className="py-2">{t("test.actions")}</th> : null}
        </tr>
      </thead>
      <tbody>
        {cases.map((c) => (
          <tr key={c.id} className="cursor-pointer border-b border-subtle hover:bg-surface-1" onClick={() => onRowClick(c)}>
            <td className="py-2 pr-4 text-foreground">{c.title}</td>
            <td className="py-2 pr-4 text-secondary">{c.case_type}</td>
            <td className="py-2 pr-4 text-secondary">{c.priority}</td>
            <td className="py-2 pr-4">
              <div className="flex flex-wrap gap-1">
                {(c.labels || []).map((l: any) => (
                  <span key={l.label} className="rounded bg-surface-3 px-1.5 py-0.5 text-xs text-foreground">
                    {l.label}
                  </span>
                ))}
              </div>
            </td>
            <td className="py-2 pr-4 text-secondary">{c.module || "-"}</td>
            {canWrite ? (
              <td className="py-2">
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => onEdit(c)}
                    className="rounded p-1 text-tertiary hover:text-foreground"
                    aria-label={t("test.edit")}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(c)}
                    className="rounded p-1 text-tertiary hover:text-red-600"
                    aria-label={t("test.delete")}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </td>
            ) : null}
          </tr>
        ))}
        {!cases.length && (
          <tr>
            <td colSpan={canWrite ? 6 : 5} className="py-4 text-center text-secondary">
              {t("test.noData")}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
};
