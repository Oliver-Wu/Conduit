/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 产能规划视图（热力图 + 明细表 + 新建）
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { CapacityHeatmap } from "@/components/custom/resources/CapacityHeatmap";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface CapacityViewProps {
  workspaceSlug: string;
  projectId: string;
}

export const CapacityView = observer(({ workspaceSlug, projectId }: CapacityViewProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    member_id: "",
    start_date: "",
    end_date: "",
    available_days: 0,
    occupied_days: 0,
    leave_days: 0,
  });

  useEffect(() => {
    void custom.fetchCapacity(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  const onSubmit = async () => {
    await custom.createCapacity(workspaceSlug, projectId, form);
    setOpen(false);
  };

  const rows = (custom.capacity.data as any[]) || [];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-base font-semibold text-foreground">{t("resource.capacity")}</div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
        >
          {t("resource.newCapacity")}
        </button>
      </div>
      <CapacityHeatmap workspaceSlug={workspaceSlug} projectId={projectId} />
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="border-b border-subtle text-left text-secondary">
            <th className="py-2 pr-4">{t("resource.members")}</th>
            <th className="py-2 pr-4">{t("resource.availableDays")}</th>
            <th className="py-2 pr-4">{t("resource.occupiedDays")}</th>
            <th className="py-2">{t("resource.leaveDays")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="border-b border-subtle">
              <td className="py-2 pr-4 text-foreground">{c.member_email || c.member}</td>
              <td className="py-2 pr-4 text-secondary">{c.available_days}</td>
              <td className="py-2 pr-4 text-secondary">{c.occupied_days}</td>
              <td className="py-2 text-secondary">{c.leave_days}</td>
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={4} className="py-4 text-center text-secondary">
                {t("test.noData")}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={() => setOpen(false)}>
          <div className="w-[380px] rounded-md bg-surface-2 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-base font-semibold text-foreground">{t("resource.newCapacity")}</div>
            <div className="mt-4 space-y-3">
              <input
                value={form.member_id}
                onChange={(e) => setForm({ ...form, member_id: e.target.value })}
                placeholder="member_id (UUID)"
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
                />
                <input
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
                />
              </div>
              <input
                type="number"
                value={form.available_days}
                onChange={(e) => setForm({ ...form, available_days: Number(e.target.value) })}
                placeholder={t("resource.availableDays")}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <input
                type="number"
                value={form.occupied_days}
                onChange={(e) => setForm({ ...form, occupied_days: Number(e.target.value) })}
                placeholder={t("resource.occupiedDays")}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <input
                type="number"
                value={form.leave_days}
                onChange={(e) => setForm({ ...form, leave_days: Number(e.target.value) })}
                placeholder={t("resource.leaveDays")}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
              >
                {t("test.cancel")}
              </button>
              <button
                type="button"
                onClick={onSubmit}
                className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
              >
                {t("test.create")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

const Page = ({ params }: { params: { workspaceSlug: string; projectId: string } }) => (
  <CapacityView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
