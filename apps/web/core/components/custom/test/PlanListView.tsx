/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试计划列表视图（行：名称/负责人/日期/进度/关联/操作）。与卡片视图切换复用。
import { useTranslation } from "@plane/i18n";

interface PlanListViewProps {
  plans: any[];
  canWrite: boolean;
  onRowClick: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

export const PlanListView = ({ plans, canWrite, onRowClick, onEdit, onDelete }: PlanListViewProps) => {
  const { t } = useTranslation();
  if (!plans.length) {
    return <div className="text-sm text-secondary">{t("test.noData")}</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-subtle text-left text-secondary">
            <th className="py-1.5 pr-4">{t("test.plans")}</th>
            <th className="py-1.5 pr-4">{t("test.owner")}</th>
            <th className="py-1.5 pr-4">{t("test.startDate")}</th>
            <th className="py-1.5 pr-4">{t("test.progress")}</th>
            <th className="py-1.5 pr-4">{t("test.linkedCycle")}/{t("test.linkedModule")}</th>
            <th className="py-1.5">{t("test.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {plans.map((p) => (
            <tr key={p.id} className="border-b border-subtle">
              <td className="py-2 pr-4">
                <button
                  type="button"
                  onClick={() => onRowClick(p.id)}
                  className="text-left text-primary-600 hover:underline"
                >
                  {p.name}
                </button>
              </td>
              <td className="py-2 pr-4 text-secondary">{p.owner_email || "-"}</td>
              <td className="py-2 pr-4 text-secondary">
                {p.start_date || "-"} ~ {p.end_date || "-"}
              </td>
              <td className="py-2 pr-4">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className="h-full rounded-full bg-accent-primary"
                      style={{ width: `${Math.min(100, Math.max(0, Number(p.progress || 0)))}%` }}
                    />
                  </div>
                  <span className="text-xs text-secondary">{Number(p.progress || 0).toFixed(0)}%</span>
                </div>
              </td>
              <td className="py-2 pr-4 text-secondary">
                {p.cycle ? `${t("test.linkedCycle")}: ${p.cycle}` : "-"}
                {p.module ? ` / ${t("test.linkedModule")}: ${p.module}` : ""}
              </td>
              <td className="py-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRowClick(p.id)}
                    className="rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
                  >
                    {t("test.planDetail")}
                  </button>
                  {canWrite ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onEdit(p.id)}
                        className="rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
                      >
                        {t("test.edit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(p.id)}
                        className="rounded border border-subtle px-2 py-1 text-xs text-red-500 hover:bg-surface-1"
                      >
                        {t("test.delete")}
                      </button>
                    </>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
