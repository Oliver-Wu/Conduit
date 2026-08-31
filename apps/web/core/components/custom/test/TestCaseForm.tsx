/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 用例新建/编辑弹窗：基本信息 + 步骤结构化编辑器 + 标签
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { StepsEditor, type TStepRow } from "@/components/custom/test/StepsEditor";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

const PRIORITIES = ["P0", "P1", "P2", "P3"];
const CASE_TYPES = ["功能", "接口", "性能", "UI"];

interface TestCaseFormProps {
  open: boolean;
  mode: "create" | "edit";
  caseObj: any | null;
  workspaceSlug: string;
  projectId: string;
  onClose: () => void;
}

export const TestCaseForm = observer(function TestCaseForm({ open, mode, caseObj, workspaceSlug, projectId, onClose }: TestCaseFormProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const [form, setForm] = useState({
    title: "",
    preconditions: "",
    expected_result: "",
    priority: "P1",
    case_type: "功能",
    version: "1.0",
    folder: "",
    labels: "",
  });
  const [steps, setSteps] = useState<TStepRow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      void custom.fetchTestSuites(workspaceSlug, projectId);
      setForm({
        title: caseObj?.title || "",
        preconditions: caseObj?.preconditions || "",
        expected_result: caseObj?.expected_result || "",
        priority: caseObj?.priority || "P1",
        case_type: caseObj?.case_type || "功能",
        version: caseObj?.version || "1.0",
        folder: caseObj?.folder || "",
        labels: (caseObj?.labels || []).map((l: any) => l.label).join(", "),
      });
      setSteps(
        (caseObj?.steps || []).map((s: any, i: number) => ({
          order: i + 1,
          action: s.action || "",
          expected: s.expected || "",
        }))
      );
    }
  }, [open, caseObj, workspaceSlug, projectId, custom]);

  if (!open) return null;
  // GUEST 只读：即使被误触发打开也直接不渲染写表单
  if (!canWrite) return null;

  const onSubmit = async () => {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const cleanSteps = steps
        .filter((s) => s.action.trim())
        .map((s, i) => ({ order: i + 1, action: s.action.trim(), expected: s.expected.trim() }));
      const body: any = {
        title: form.title.trim(),
        preconditions: form.preconditions,
        expected_result: form.expected_result,
        priority: form.priority,
        case_type: form.case_type,
        version: form.version,
        folder: form.folder || null,
        steps: cleanSteps,
      };
      if (mode === "create") {
        const labels = form.labels
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        await custom.createTestCase(workspaceSlug, projectId, { ...body, labels });
      } else if (caseObj?.id) {
        await custom.updateTestCase(workspaceSlug, projectId, caseObj.id, body);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const folders = (custom.testSuites.data as any[]) || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={onClose}>
      <div className="flex max-h-[90vh] w-[640px] flex-col overflow-hidden rounded-md bg-surface-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-subtle p-4 text-base font-semibold text-foreground">
          {mode === "edit" ? t("test.editCase") : t("test.createCase")}
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={t("test.caseTitle")}
            className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
          />
          <textarea
            value={form.preconditions}
            onChange={(e) => setForm({ ...form, preconditions: e.target.value })}
            placeholder={t("test.preconditions")}
            className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="rounded border border-subtle bg-surface-1 px-2 py-2 text-sm text-foreground"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {t("test.priority")}: {p}
                </option>
              ))}
            </select>
            <select
              value={form.case_type}
              onChange={(e) => setForm({ ...form, case_type: e.target.value })}
              className="rounded border border-subtle bg-surface-1 px-2 py-2 text-sm text-foreground"
            >
              {CASE_TYPES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={form.folder}
              onChange={(e) => setForm({ ...form, folder: e.target.value })}
              className="rounded border border-subtle bg-surface-1 px-2 py-2 text-sm text-foreground"
            >
              <option value="">{t("test.folder")}: -</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={form.version}
              onChange={(e) => setForm({ ...form, version: e.target.value })}
              placeholder={t("test.version")}
              className="rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
            />
            <input
              value={form.labels}
              onChange={(e) => setForm({ ...form, labels: e.target.value })}
              placeholder={t("test.label")}
              disabled={mode === "edit"}
              className="rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground disabled:opacity-50"
            />
          </div>
          <textarea
            value={form.expected_result}
            onChange={(e) => setForm({ ...form, expected_result: e.target.value })}
            placeholder={t("test.expectedResult")}
            className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
          />
          <div>
            <div className="mb-1 text-xs font-medium text-secondary">{t("test.steps")}</div>
            <StepsEditor steps={steps} onChange={setSteps} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-subtle p-4">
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
            disabled={saving || !form.title.trim()}
            className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80 disabled:opacity-50"
          >
            {saving ? t("test.loading") : t("test.save")}
          </button>
        </div>
      </div>
    </div>
  );
});
