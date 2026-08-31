/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 分配矩阵视图（矩阵 + 技能档案抽屉 + 维护分配比例）
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { AllocationMatrix } from "@/components/custom/resources/AllocationMatrix";
import { SkillProfileDrawer } from "@/components/custom/resources/SkillProfileDrawer";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface MatrixViewProps {
  workspaceSlug: string;
  projectId: string;
}

export const MatrixView = observer(({ workspaceSlug, projectId }: MatrixViewProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    member_id: "",
    project_id: "",
    allocation_pct: 0,
  });

  useEffect(() => {
    void custom.fetchMatrix(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  const data = custom.matrix.data as any;
  const selectedMember =
    (data?.members || []).find(
      (m: any) => m.member_id === custom.resourceSkillUI.selectedMemberId
    ) || null;

  const onSubmit = async () => {
    await custom.createAllocation(workspaceSlug, projectId, form);
    setOpen(false);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-base font-semibold text-foreground">{t("resource.matrix")}</div>
        <button
          type="button"
          onClick={() => {
            setForm({
              member_id: "",
              project_id: data?.projects?.[0]?.id || "",
              allocation_pct: 0,
            });
            setOpen(true);
          }}
          className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
        >
          {t("resource.newMemberSkill")}（{t("resource.allocationPct")}）
        </button>
      </div>
      <AllocationMatrix
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        onMemberClick={(id) => custom.resourceSkillUI.setSelectedMemberId(id)}
      />
      <SkillProfileDrawer
        open={custom.resourceSkillUI.drawerOpen}
        member={selectedMember}
        onClose={() => custom.resourceSkillUI.setDrawerOpen(false)}
      />

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={() => setOpen(false)}>
          <div className="w-[340px] rounded-md bg-surface-2 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-base font-semibold text-foreground">
              {t("resource.matrix")} · {t("test.save")}
            </div>
            <div className="mt-4 space-y-3">
              <input
                value={form.member_id}
                onChange={(e) => setForm({ ...form, member_id: e.target.value })}
                placeholder="member_id (UUID)"
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <select
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              >
                {(data?.projects || []).map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={form.allocation_pct}
                onChange={(e) => setForm({ ...form, allocation_pct: Number(e.target.value) })}
                placeholder={t("resource.allocationPct")}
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
                {t("test.save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

const Page = ({ params }: { params: { workspaceSlug: string; projectId: string } }) => (
  <MatrixView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
