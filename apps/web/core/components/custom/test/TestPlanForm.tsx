/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试计划新建/编辑弹窗（名称/描述/日期；cycle/module 关联可选）
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface TestPlanFormProps {
  open: boolean;
  mode: "create" | "edit";
  plan: any | null;
  workspaceSlug: string;
  projectId: string;
  onClose: () => void;
}

export const TestPlanForm = observer(function TestPlanForm({ open, mode, plan, workspaceSlug, projectId, onClose }: TestPlanFormProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const [form, setForm] = useState({
    name: "",
    description: "",
    start_date: "",
    end_date: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        name: plan?.name || "",
        description: plan?.description || "",
        start_date: plan?.start_date || "",
        end_date: plan?.end_date || "",
      });
    }
  }, [open, plan]);

  if (!open) return null;
  // GUEST 只读：即使被误触发打开也直接不渲染写表单
  if (!canWrite) return null;

  const onSubmit = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      if (mode === "edit" && plan?.id) {
        await custom.updateTestPlan(workspaceSlug, projectId, plan.id, {
          ...form,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
        });
      } else {
        await custom.createTestPlan(workspaceSlug, projectId, {
          ...form,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={onClose}>
      <div className="w-[400px] rounded-md bg-surface-2 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="text-base font-semibold text-foreground">
          {mode === "edit" ? t("test.editPlan") : t("test.createPlan")}
        </div>
        <div className="mt-4 space-y-3">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={t("test.planName")}
            className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder={t("test.description")}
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
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
          >
            {t("test.cancel")}
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={saving || !form.name.trim()}
            className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80 disabled:opacity-50"
          >
            {saving ? t("test.loading") : t("test.save")}
          </button>
        </div>
      </div>
    </div>
  );
});
