/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试用例详情抽屉：用例信息 + 「加入计划」入口（复用 assignCases 写入 PlanCase）。
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { X } from "lucide-react";
import { useTranslation } from "@plane/i18n";
// hooks
import { useCustom } from "@/hooks/store/use-custom";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";

export interface TTestCaseDetail {
  id?: string;
  title: string;
  preconditions?: string;
  steps?: Array<{ order: number; action: string; expected: string }>;
  expected_result?: string;
  priority?: string;
  case_type?: string;
  version?: string;
  labels?: Array<{ label: string }>;
}

interface TestCaseDrawerProps {
  open: boolean;
  caseObj: TTestCaseDetail | null;
  workspaceSlug: string;
  projectId: string;
  onClose: () => void;
}

export const TestCaseDrawer = observer(function TestCaseDrawer({
  open,
  caseObj,
  workspaceSlug,
  projectId,
  onClose,
}: TestCaseDrawerProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [targetPlanId, setTargetPlanId] = useState("");
  const [saving, setSaving] = useState(false);
  const [justAdded, setJustAdded] = useState<string | null>(null);

  const plans = (custom.testPlans.data as any[]) || [];

  // 打开抽屉时拉取计划列表，并重置选择状态。
  useEffect(() => {
    if (open) {
      void custom.fetchTestPlans(workspaceSlug, projectId);
      setPickerOpen(false);
      setTargetPlanId("");
      setJustAdded(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, caseObj?.id, workspaceSlug, projectId]);

  if (!open) return null;

  const onAddToPlan = async () => {
    if (!targetPlanId || !caseObj?.id) return;
    setSaving(true);
    try {
      await custom.assignCases(workspaceSlug, projectId, targetPlanId, [caseObj.id]);
      const planName = plans.find((p) => p.id === targetPlanId)?.name || "";
      setJustAdded(planName);
      setPickerOpen(false);
      setTargetPlanId("");
    } catch (_err: any) {
      // 错误已由 store 兜底提示
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20" onClick={onClose}>
      <div
        className="flex h-full w-[480px] flex-col overflow-hidden bg-surface-2 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-subtle p-4">
          <div className="text-lg font-semibold text-foreground">{caseObj?.title || "-"}</div>
          <button type="button" className="text-secondary hover:text-foreground" onClick={onClose} aria-label={t("test.close")}>
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-2 text-sm text-secondary">
            <div>
              {t("test.preconditions")}：{caseObj?.preconditions || "-"}
            </div>
            <div>
              {t("test.expectedResult")}：{caseObj?.expected_result || "-"}
            </div>
            <div>
              {t("test.priority")}：{caseObj?.priority || "-"} ｜ {t("test.caseType")}：
              {caseObj?.case_type || "-"} ｜ {t("test.version")}：{caseObj?.version || "-"}
            </div>
          </div>
          {caseObj?.labels?.length ? (
            <div className="mt-3 flex flex-wrap gap-1">
              {caseObj.labels.map((l) => (
                <span key={l.label} className="rounded bg-surface-3 px-2 py-0.5 text-xs text-foreground">
                  {l.label}
                </span>
              ))}
            </div>
          ) : null}
          <div className="mt-4 text-sm font-semibold text-foreground">{t("test.steps")}</div>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-secondary">
            {(caseObj?.steps || []).map((s) => (
              <li key={s.order}>
                {s.action} → {s.expected}
              </li>
            ))}
            {!caseObj?.steps?.length && <li>{t("test.noData")}</li>}
          </ol>
        </div>

        {canWrite ? (
          <div className="border-t border-subtle p-4">
            {justAdded ? (
              <div className="rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600">
                {t("test.addedToPlan")}
                {justAdded ? `：${justAdded}` : ""}
              </div>
            ) : pickerOpen ? (
              <div className="space-y-2">
                {plans.length ? (
                  <select
                    value={targetPlanId}
                    onChange={(e) => setTargetPlanId(e.target.value)}
                    className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
                  >
                    <option value="" disabled>
                      {t("test.selectPlan")}
                    </option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="text-xs text-secondary">{t("test.noPlanHint")}</div>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
                  >
                    {t("test.cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={onAddToPlan}
                    disabled={saving || !targetPlanId}
                    className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80 disabled:opacity-50"
                  >
                    {saving ? t("test.loading") : t("test.save")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
              >
                {t("test.addToPlan")}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
});
