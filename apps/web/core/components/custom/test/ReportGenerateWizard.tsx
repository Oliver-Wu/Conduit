/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 生成报告向导（三步 Modal：选计划 → 指标口径 → 命名与确认）。
import { useEffect, useState } from "react";
import { useTranslation } from "@plane/i18n";
import { TOAST_TYPE, setToast } from "@plane/propel/toast";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface ReportGenerateWizardProps {
  open: boolean;
  workspaceSlug: string;
  projectId: string;
  plans: Array<{ id: string; name: string }>;
  /** 默认选中的计划（报告页当前选中计划或第一个计划）。 */
  defaultPlanId?: string;
  onClose: () => void;
  /** 生成成功后回调（参数为新快照）。 */
  onGenerated: (snapshot: any) => void;
}

const pad = (n: number): string => String(n).padStart(2, "0");

const formatDefaultName = (planName: string): string => {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
  return `${planName} ${stamp} 报告`;
};

export const ReportGenerateWizard = ({
  open,
  workspaceSlug,
  projectId,
  plans,
  defaultPlanId,
  onClose,
  onGenerated,
}: ReportGenerateWizardProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const [step, setStep] = useState(1);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(defaultPlanId || "");
  const [includeTrend, setIncludeTrend] = useState(true);
  const [includePdf, setIncludePdf] = useState(false);
  const [name, setName] = useState("");
  const [remark, setRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // 打开时重置步骤 + 默认计划 + 默认名。
  useEffect(() => {
    if (open) {
      setStep(1);
      const pid = defaultPlanId || plans[0]?.id || "";
      setSelectedPlanId(pid);
      setName(pid ? formatDefaultName(plans.find((p) => p.id === pid)?.name || "") : "");
      setIncludeTrend(true);
      setIncludePdf(false);
      setRemark("");
      setSubmitting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const onPlanChange = (pid: string) => {
    setSelectedPlanId(pid);
    const p = plans.find((x) => x.id === pid);
    setName(p ? formatDefaultName(p.name) : "");
  };

  const canNext = step === 1 ? !!selectedPlanId : true;

  const onGenerate = async () => {
    if (!selectedPlanId) return;
    setSubmitting(true);
    try {
      const snapshot = await custom.generateReport(workspaceSlug, projectId, {
        plan_id: selectedPlanId,
        name: name?.trim() || formatDefaultName(selectedPlan?.name || ""),
        remark: remark?.trim() || "",
        include_trend: includeTrend,
        include_pdf: includePdf,
      });
      setToast({ type: TOAST_TYPE.SUCCESS, title: t("test.reportGenerated") });
      onGenerated(snapshot);
      onClose();
    } catch (err: any) {
      setToast({
        type: TOAST_TYPE.ERROR,
        title: err?.message || t("test.reportGenerated"),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={onClose}>
      <div
        className="w-[460px] rounded-md bg-surface-2 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 text-base font-semibold text-foreground">{t("test.generateReport")}</div>
        <div className="mb-4 text-xs text-tertiary">
          {t("test.wizardStepPlan")} · {t("test.wizardStepMetric")} · {t("test.wizardStepConfirm")}（
          {step}/3）
        </div>

        {step === 1 ? (
          <div className="space-y-3">
            <div className="text-sm font-medium text-secondary">{t("test.wizardStepPlan")}</div>
            {plans.length === 0 ? (
              <div className="text-sm text-secondary">{t("test.generateReportTooltip")}</div>
            ) : (
              <select
                value={selectedPlanId}
                onChange={(e) => onPlanChange(e.target.value)}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              >
                <option value="" disabled>
                  {t("test.plans")}
                </option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-3">
            <div className="text-sm font-medium text-secondary">{t("test.wizardStepMetric")}</div>
            <div className="rounded border border-subtle bg-surface-1 px-3 py-2 text-xs text-secondary">
              {t("test.denominatorHint")}
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={includeTrend}
                onChange={(e) => setIncludeTrend(e.target.checked)}
              />
              {t("test.includeTrend")}
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={includePdf}
                onChange={(e) => setIncludePdf(e.target.checked)}
              />
              {t("test.includePdf")}
            </label>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-3">
            <div className="text-sm font-medium text-secondary">{t("test.wizardStepConfirm")}</div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("test.reportName")}
              className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
            />
            <textarea
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={t("test.comment")}
              className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
            />
            <div className="rounded border border-subtle bg-surface-1 px-3 py-2 text-xs text-secondary">
              {selectedPlan?.name} · {t("test.total")} · {t("test.executed")} · {t("test.passRate")}
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex justify-between gap-2">
          <div>
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
              >
                {t("test.previousStep")}
              </button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
            >
              {t("test.cancel")}
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                disabled={!canNext}
                className={`rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80 ${
                  !canNext ? "cursor-not-allowed opacity-50" : ""
                }`}
              >
                {t("test.nextStep")}
              </button>
            ) : (
              <button
                type="button"
                onClick={onGenerate}
                disabled={submitting || !selectedPlanId}
                className={`rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80 ${
                  submitting ? "cursor-not-allowed opacity-60" : ""
                }`}
              >
                {t("test.generateReport")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
