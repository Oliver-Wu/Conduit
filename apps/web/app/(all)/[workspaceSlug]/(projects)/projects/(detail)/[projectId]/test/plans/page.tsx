/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试计划视图（v2.1：统一页头 + 卡片/列表视图切换 + 搜索 + 状态筛选 + 空态引导）。
import { useEffect, useMemo, useState } from "react";
import { observer } from "mobx-react";
import { useNavigate } from "react-router";
import { useTranslation } from "@plane/i18n";
// components
import { TestPageHeader, PrimaryActionButton } from "@/components/custom/test/TestPageHeader";
import { TestPlanCard } from "@/components/custom/test/TestPlanCard";
import { PlanListView } from "@/components/custom/test/PlanListView";
import { TestPlanForm } from "@/components/custom/test/TestPlanForm";
import { TestPlanDrawer } from "@/components/custom/test/TestPlanDrawer";
import { TestCaseSelector } from "@/components/custom/test/TestCaseSelector";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

type TViewMode = "card" | "list";
type TStatusFilter = "all" | "in_progress" | "not_started" | "completed";

interface TestPlansViewProps {
  workspaceSlug: string;
  projectId: string;
  onExecutePlan?: (planId: string) => void;
}

export const TestPlansView = observer(({ workspaceSlug, projectId, onExecutePlan }: TestPlansViewProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const [formOpen, setFormOpen] = useState(false);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [viewMode, setViewMode] = useState<TViewMode>("card");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TStatusFilter>("all");

  useEffect(() => {
    void custom.fetchTestPlans(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  const plans = (custom.testPlans.data as any[]) || [];
  const selectedPlanId = custom.testPlanUI.selectedPlanId;
  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || null;

  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      const name = (p.name || "").toLowerCase();
      if (search && !name.includes(search.toLowerCase())) return false;
      const progress = Number(p.progress || 0);
      if (statusFilter === "in_progress") return progress > 0 && progress < 100;
      if (statusFilter === "not_started") return progress <= 0;
      if (statusFilter === "completed") return progress >= 100;
      return true;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, search, statusFilter]);

  const onOpenCreate = () => {
    custom.testPlanUI.setFormMode("create");
    setFormOpen(true);
  };

  const onOpenEdit = (id: string) => {
    custom.testPlanUI.setSelectedPlanId(id);
    custom.testPlanUI.setFormMode("edit");
    setFormOpen(true);
  };

  // 详情抽屉的「编辑」按钮（无参数，复用当前选中计划）。
  const onEditFromDrawer = () => {
    custom.testPlanUI.setFormMode("edit");
    setFormOpen(true);
  };

  const onDeletePlan = async (id: string) => {
    if (!window.confirm(t("test.deletePlanConfirm"))) return;
    try {
      await custom.deleteTestPlan(workspaceSlug, projectId, id);
    } catch (_err: any) {
      // 错误已由 store 兜底提示
    }
  };

  const onCardClick = (id: string) => {
    custom.testPlanUI.setSelectedPlanId(id);
    custom.testPlanUI.setDetailDrawerOpen(true);
  };

  const onNavigateToReports = () => {
    custom.testPlanUI.setDetailDrawerOpen(false);
    navigate(`?tab=reports&planId=${selectedPlanId}`);
  };

  // 「去执行」：关闭抽屉并切到执行视图，自动选中该计划。
  // 优先使用容器传入的回调；若直接以 /test/plans 路由进入（无回调），则自行导航到容器路径。
  const onExecute = (id: string) => {
    custom.testPlanUI.setDetailDrawerOpen(false);
    if (onExecutePlan) {
      onExecutePlan(id);
    } else {
      navigate(`/${workspaceSlug}/projects/${projectId}/test?tab=execute&planId=${id}`);
    }
  };

  return (
    <div>
      <TestPageHeader
        title={t("test.plans")}
        action={
          canWrite ? (
            <PrimaryActionButton onClick={onOpenCreate} label={t("test.newPlan")} />
          ) : null
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("test.searchPlanPlaceholder")}
          className="min-w-48 rounded border border-subtle bg-surface-1 px-3 py-1.5 text-xs text-foreground"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TStatusFilter)}
          className="rounded border border-subtle bg-surface-1 px-2 py-1.5 text-xs text-foreground"
        >
          <option value="all">{t("test.statusAll")}</option>
          <option value="in_progress">{t("test.statusInProgress")}</option>
          <option value="not_started">{t("test.statusNotStarted")}</option>
          <option value="completed">{t("test.statusCompleted")}</option>
        </select>
        <div className="ml-auto flex overflow-hidden rounded border border-subtle">
          <button
            type="button"
            onClick={() => setViewMode("card")}
            className={`px-3 py-1.5 text-xs ${
              viewMode === "card" ? "bg-accent-primary text-on-color" : "bg-surface-1 text-foreground hover:bg-surface-2"
            }`}
          >
            {t("test.cardView")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`px-3 py-1.5 text-xs ${
              viewMode === "list" ? "bg-accent-primary text-on-color" : "bg-surface-1 text-foreground hover:bg-surface-2"
            }`}
          >
            {t("test.listView")}
          </button>
        </div>
      </div>

      {custom.testPlans.isLoading ? (
        <div className="text-sm text-secondary">{t("test.loading")}</div>
      ) : plans.length === 0 ? (
        <div className="rounded-md border border-subtle bg-surface-2 p-6 text-center">
          <div className="text-sm font-medium text-foreground">{t("test.plans")}</div>
          <div className="mt-1 text-xs text-secondary">{t("test.noData")}</div>
          {canWrite ? (
            <button
              type="button"
              onClick={onOpenCreate}
              className="mt-3 rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
            >
              {t("test.newPlan")}
            </button>
          ) : (
            <div className="mt-3 text-xs text-tertiary">{t("test.readOnlyHint")}</div>
          )}
        </div>
      ) : viewMode === "card" ? (
        <div className="flex flex-wrap gap-3">
          {filteredPlans.map((p) => (
            <TestPlanCard
              key={p.id}
              plan={p}
              onClick={onCardClick}
              workspaceSlug={workspaceSlug}
              projectId={projectId}
            />
          ))}
          {!filteredPlans.length && <div className="text-sm text-secondary">{t("test.noData")}</div>}
        </div>
      ) : (
        <PlanListView
          plans={filteredPlans}
          canWrite={canWrite}
          onRowClick={onCardClick}
          onEdit={onOpenEdit}
          onDelete={onDeletePlan}
        />
      )}

      <TestPlanForm
        open={formOpen}
        mode={custom.testPlanUI.formMode}
        plan={custom.testPlanUI.formMode === "edit" ? selectedPlan : null}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        onClose={() => setFormOpen(false)}
      />

      <TestPlanDrawer
        open={custom.testPlanUI.detailDrawerOpen}
        planId={selectedPlanId}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        onClose={() => custom.testPlanUI.setDetailDrawerOpen(false)}
        onAssignClick={() => setSelectorOpen(true)}
        onNavigateToReports={onNavigateToReports}
        onExecute={onExecute}
        onEditClick={onEditFromDrawer}
      />

      <TestCaseSelector
        open={selectorOpen}
        planId={selectedPlanId}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        onClose={() => setSelectorOpen(false)}
      />
    </div>
  );
});

const Page = ({ params }: { params: { workspaceSlug: string; projectId: string } }) => (
  <TestPlansView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
