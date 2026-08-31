/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试计划详情抽屉：计划信息 + 关联 cycle/module 跳转 + 已分配用例列表 + 操作按钮
import { useEffect } from "react";
import { observer } from "mobx-react";
import { X, ExternalLink, Trash2 } from "lucide-react";
import { useTranslation } from "@plane/i18n";
// components
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

const RESULT_BADGE: Record<string, string> = {
  pass: "bg-emerald-500/10 text-emerald-600",
  fail: "bg-red-500/10 text-red-600",
  blocked: "bg-amber-500/10 text-amber-600",
  skip: "bg-slate-500/10 text-slate-600",
  na: "bg-slate-500/10 text-slate-600",
};

interface TestPlanDrawerProps {
  open: boolean;
  planId: string | null;
  workspaceSlug: string;
  projectId: string;
  onClose: () => void;
  onAssignClick: () => void;
  onNavigateToReports: () => void;
  onExecute: (planId: string) => void;
  onEditClick: () => void;
}

export const TestPlanDrawer = observer(function TestPlanDrawer({
  open,
  planId,
  workspaceSlug,
  projectId,
  onClose,
  onAssignClick,
  onNavigateToReports,
  onExecute,
  onEditClick,
}: TestPlanDrawerProps) {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const plan = custom.testPlanDetail.data as any;
  const planCases = (custom.planCases.data as any[]) || [];

  useEffect(() => {
    if (open && planId) {
      void custom.fetchTestPlanDetail(workspaceSlug, projectId, planId);
      void custom.fetchPlanCases(workspaceSlug, projectId, planId);
    }
  }, [open, planId, workspaceSlug, projectId, custom]);

  if (!open) return null;

  const onRemoveCase = async (planCaseId: string) => {
    if (!planId) return;
    if (!window.confirm(t("test.removeAssignConfirm"))) return;
    await custom.removePlanCase(workspaceSlug, projectId, planId, planCaseId);
  };

  const onDeletePlan = async () => {
    if (!planId) return;
    if (!window.confirm(t("test.deletePlanConfirm"))) return;
    await custom.deleteTestPlan(workspaceSlug, projectId, planId);
    custom.testPlanUI.setDetailDrawerOpen(false);
    custom.testPlanUI.setSelectedPlanId(null);
  };

  const progress = Number(plan?.progress || 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20" onClick={onClose}>
      <div
        className="flex h-full w-[520px] flex-col overflow-hidden bg-surface-2 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-subtle p-4">
          <div className="text-lg font-semibold text-foreground">{t("test.planDetail")}</div>
          <button type="button" className="text-secondary hover:text-foreground" onClick={onClose} aria-label={t("test.close")}>
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {custom.testPlanDetail.isLoading ? (
            <div className="text-sm text-secondary">{t("test.loading")}</div>
          ) : plan ? (
            <div className="space-y-4">
              <div>
                <div className="text-base font-semibold text-foreground">{plan.name}</div>
                {plan.description ? (
                  <div className="mt-1 text-sm text-secondary">{plan.description}</div>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded border border-subtle bg-surface-1 p-2">
                  <div className="text-xs text-secondary">{t("test.owner")}</div>
                  <div className="text-foreground">{plan.owner_email || "-"}</div>
                </div>
                <div className="rounded border border-subtle bg-surface-1 p-2">
                  <div className="text-xs text-secondary">{t("test.progress")}</div>
                  <div className="text-foreground">{progress.toFixed(0)}%</div>
                </div>
                <div className="rounded border border-subtle bg-surface-1 p-2">
                  <div className="text-xs text-secondary">{t("test.assignedCount")}</div>
                  <div className="text-foreground">{plan.assigned_count ?? 0}</div>
                </div>
                <div className="rounded border border-subtle bg-surface-1 p-2">
                  <div className="text-xs text-secondary">{t("test.executed")}</div>
                  <div className="text-foreground">{plan.executed_count ?? 0}</div>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-accent-primary" style={{ width: `${progress}%` }} />
              </div>

              <div className="flex gap-2 text-sm">
                <a
                  href={`/${workspaceSlug}/projects/${projectId}/cycles/${plan.cycle || ""}/`}
                  className="inline-flex items-center gap-1 rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
                >
                  {t("test.linkedCycle")} <ExternalLink size={12} />
                </a>
                <a
                  href={`/${workspaceSlug}/projects/${projectId}/modules/${plan.module || ""}/`}
                  className="inline-flex items-center gap-1 rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
                >
                  {t("test.linkedModule")} <ExternalLink size={12} />
                </a>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-foreground">{t("test.cases")}</div>
                  {canWrite ? (
                    <button
                      type="button"
                      onClick={onAssignClick}
                      className="rounded bg-accent-primary px-3 py-1 text-xs text-on-color hover:bg-accent-primary/80"
                    >
                      {t("test.assignCases")}
                    </button>
                  ) : null}
                </div>
                <div className="mt-2 space-y-1">
                  {planCases.map((pc: any) => (
                    <div key={pc.id} className="flex items-center justify-between rounded border border-subtle bg-surface-1 px-3 py-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-foreground">{pc.case?.title || "-"}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-secondary">
                          <span>{pc.case?.priority || "-"}</span>
                          <span>{pc.case?.case_type || "-"}</span>
                          {pc.latest_execution ? (
                            <span className={`rounded px-1.5 py-0.5 text-xs ${RESULT_BADGE[pc.latest_execution.result] || ""}`}>
                              {t(`test.${pc.latest_execution.result}`)}
                            </span>
                          ) : (
                            <span className="text-tertiary">{t("test.noExecution")}</span>
                          )}
                        </div>
                      </div>
                      {canWrite ? (
                        <button
                          type="button"
                          onClick={() => onRemoveCase(pc.id)}
                          className="ml-2 text-tertiary hover:text-red-600"
                          aria-label={t("test.delete")}
                        >
                          <Trash2 size={14} />
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {!planCases.length && <div className="text-sm text-secondary">{t("test.notAssigned")}</div>}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-secondary">{t("test.noData")}</div>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-subtle p-4">
          <button
            type="button"
            onClick={() => plan?.id && onExecute(plan.id)}
            className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
          >
            {t("test.goExecute")}
          </button>
          <button
            type="button"
            onClick={onNavigateToReports}
            className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
          >
            {t("test.viewReport")}
          </button>
          {canWrite ? (
            <button
              type="button"
              onClick={onEditClick}
              className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
            >
              {t("test.edit")}
            </button>
          ) : null}
          {canWrite ? (
            <button
              type="button"
              onClick={onDeletePlan}
              className="ml-auto rounded border border-red-500/30 px-3 py-1.5 text-xs text-red-600 hover:bg-red-500/10"
            >
              {t("test.delete")}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
});
