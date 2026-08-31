/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions, jsx-a11y/prefer-tag-over-role */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试计划卡片（网格展示：名称/负责人/日期/进度/关联 cycle/module）。
// v2.1：点击卡片打开详情；关联 cycle/module 可点击跳转原生页面。
import { useTranslation } from "@plane/i18n";
import { useNavigate } from "react-router";

export interface TTestPlanCard {
  id: string;
  name: string;
  description?: string;
  progress: number;
  assigned_count?: number;
  executed_count?: number;
  owner_email?: string;
  start_date?: string;
  end_date?: string;
  cycle?: string | null;
  module?: string | null;
}

interface TestPlanCardProps {
  plan: TTestPlanCard;
  onClick?: (id: string) => void;
  workspaceSlug?: string;
  projectId?: string;
}

export const TestPlanCard = ({ plan, onClick, workspaceSlug, projectId }: TestPlanCardProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const goCycle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (plan.cycle && workspaceSlug && projectId) {
      navigate(`/${workspaceSlug}/projects/${projectId}/cycles/${plan.cycle}`);
    }
  };
  const goModule = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (plan.module && workspaceSlug && projectId) {
      navigate(`/${workspaceSlug}/projects/${projectId}/modules/${plan.module}`);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onClick?.(plan.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick?.(plan.id);
      }}
      className="min-w-64 cursor-pointer rounded-md border border-subtle bg-surface-2 p-4 text-left transition-colors hover:bg-surface-1"
    >
      <div className="text-sm font-semibold text-foreground">{plan.name}</div>
      <div className="mt-1 text-xs text-secondary">
        {t("test.progress")}：{Number(plan.progress || 0).toFixed(0)}%
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
        <div
          className="h-full rounded-full bg-accent-primary transition-all"
          style={{ width: `${Math.min(100, Math.max(0, Number(plan.progress || 0)))}%` }}
        />
      </div>
      <div className="mt-2 flex gap-3 text-xs text-secondary">
        <span>
          {t("test.assignedCount")}：{plan.assigned_count ?? 0}
        </span>
        <span>
          {t("test.executed")}：{plan.executed_count ?? 0}
        </span>
      </div>
      <div className="mt-2 text-xs text-secondary">
        {t("test.owner")}：{plan.owner_email || "-"}
      </div>
      {(plan.cycle || plan.module) && (
        <div className="mt-2 flex gap-3 text-xs">
          {plan.cycle ? (
            <button
              type="button"
              onClick={goCycle}
              className="text-primary-600 hover:underline"
            >
              {t("test.linkedCycle")} →
            </button>
          ) : null}
          {plan.module ? (
            <button
              type="button"
              onClick={goModule}
              className="text-primary-600 hover:underline"
            >
              {t("test.linkedModule")} →
            </button>
          ) : null}
        </div>
      )}
      {(plan.start_date || plan.end_date) && (
        <div className="mt-1 text-xs text-tertiary">
          {plan.start_date || "-"} ~ {plan.end_date || "-"}
        </div>
      )}
    </div>
  );
};
