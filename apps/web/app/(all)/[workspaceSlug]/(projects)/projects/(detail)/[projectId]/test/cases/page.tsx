/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 用例库视图（v2.1：统一页头主按钮 + 空态引导；保留筛选/表格/新建编辑/详情抽屉）。
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { TestPageHeader, PrimaryActionButton } from "@/components/custom/test/TestPageHeader";
import { CaseFilterBar, type TCaseFilter } from "@/components/custom/test/CaseFilterBar";
import { CaseTable } from "@/components/custom/test/CaseTable";
import { TestCaseForm } from "@/components/custom/test/TestCaseForm";
import { TestCaseDrawer } from "@/components/custom/test/TestCaseDrawer";
import { useTestWritePermission } from "@/components/custom/test/use-test-permission";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

const EMPTY_FILTER: TCaseFilter = { q: "", case_type: "", priority: "", label: "", folder: "", archived: "false" };

interface TestCasesViewProps {
  workspaceSlug: string;
  projectId: string;
}

export const TestCasesView = observer(({ workspaceSlug, projectId }: TestCasesViewProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const canWrite = useTestWritePermission(workspaceSlug, projectId);
  const [filters, setFilters] = useState<TCaseFilter>(EMPTY_FILTER);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editCase, setEditCase] = useState<any | null>(null);

  useEffect(() => {
    void custom.fetchTestCases(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  // 筛选变化后重新拉取
  useEffect(() => {
    const params: Record<string, string> = {};
    if (filters.q) params.q = filters.q;
    if (filters.case_type) params.case_type = filters.case_type;
    if (filters.priority) params.priority = filters.priority;
    if (filters.label) params.label = filters.label;
    if (filters.folder) params.folder = filters.folder;
    params.archived = filters.archived;
    void custom.fetchTestCases(workspaceSlug, projectId, params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceSlug, projectId, filters, custom]);

  const cases = (custom.testCases.data as any[]) || [];
  const selectedCase = cases.find((c) => c.id === custom.testCaseUI.selectedCaseId) || null;

  const onOpenCreate = () => {
    setFormMode("create");
    setEditCase(null);
    setFormOpen(true);
  };

  const onOpenEdit = (caseObj: any) => {
    setFormMode("edit");
    setEditCase(caseObj);
    setFormOpen(true);
  };

  const onDelete = async (caseObj: any) => {
    if (!window.confirm(t("test.deleteCaseConfirm"))) return;
    await custom.deleteTestCase(workspaceSlug, projectId, caseObj.id);
  };

  return (
    <div>
      <TestPageHeader
        title={t("test.cases")}
        action={
          canWrite ? (
            <PrimaryActionButton onClick={onOpenCreate} label={t("test.newCase")} />
          ) : null
        }
      />

      <CaseFilterBar workspaceSlug={workspaceSlug} projectId={projectId} filters={filters} onChange={setFilters} />

      {custom.testCases.isLoading ? (
        <div className="text-sm text-secondary">{t("test.loading")}</div>
      ) : cases.length === 0 ? (
        <div className="mt-3 rounded-md border border-subtle bg-surface-2 p-6 text-center">
          <div className="text-sm font-medium text-foreground">{t("test.cases")}</div>
          <div className="mt-1 text-xs text-secondary">{t("test.noData")}</div>
          {canWrite ? (
            <button
              type="button"
              onClick={onOpenCreate}
              className="mt-3 rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
            >
              {t("test.newCase")}
            </button>
          ) : (
            <div className="mt-3 text-xs text-tertiary">{t("test.readOnlyHint")}</div>
          )}
        </div>
      ) : (
        <CaseTable
          cases={cases}
          canWrite={canWrite}
          onRowClick={(c) => custom.testCaseUI.setSelectedCaseId(c.id)}
          onEdit={onOpenEdit}
          onDelete={onDelete}
        />
      )}

      <TestCaseForm
        open={formOpen}
        mode={formMode}
        caseObj={editCase}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        onClose={() => setFormOpen(false)}
      />

      <TestCaseDrawer
        open={custom.testCaseUI.drawerOpen}
        caseObj={selectedCase}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        onClose={() => custom.testCaseUI.setDrawerOpen(false)}
      />
    </div>
  );
});

const Page = ({ params }: { params: { workspaceSlug: string; projectId: string } }) => (
  <TestCasesView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
