/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 技能档案视图（表格 + 新建成员技能）
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface SkillsViewProps {
  workspaceSlug: string;
  projectId: string;
}

export const SkillsView = observer(({ workspaceSlug, projectId }: SkillsViewProps) => {
  const { t } = useTranslation();
  const custom = useCustom();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    member_id: "",
    skill_tag: "",
    proficiency: 3,
    role: "",
  });

  useEffect(() => {
    void custom.fetchMemberSkills(workspaceSlug, projectId);
    void custom.fetchSkillTags(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  const onSubmit = async () => {
    await custom.createMemberSkill(workspaceSlug, projectId, form);
    setOpen(false);
  };

  const skills = custom.memberSkills.data as any[];
  const tags = custom.skillTags.data as any[];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-base font-semibold text-foreground">{t("resource.skills")}</div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
        >
          {t("resource.newMemberSkill")}
        </button>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-subtle text-left text-secondary">
            <th className="py-2 pr-4">{t("resource.members")}</th>
            <th className="py-2 pr-4">{t("resource.skill")}</th>
            <th className="py-2 pr-4">{t("resource.proficiency")}</th>
            <th className="py-2">{t("resource.role")}</th>
          </tr>
        </thead>
        <tbody>
          {skills.map((s) => (
            <tr key={s.id} className="border-b border-subtle">
              <td className="py-2 pr-4 text-foreground">{s.member_email || s.member}</td>
              <td className="py-2 pr-4 text-secondary">{s.skill_name}</td>
              <td className="py-2 pr-4">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <span
                      // eslint-disable-next-line react/no-array-index-key -- fixed 5-dot rating; items have no identity
                      key={idx}
                      className={`h-2 w-2 rounded-full ${idx < s.proficiency ? "bg-accent-primary" : "bg-surface-3"}`}
                    />
                  ))}
                </div>
              </td>
              <td className="py-2 text-secondary">{s.role}</td>
            </tr>
          ))}
          {!skills.length && (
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
            <div className="text-base font-semibold text-foreground">{t("resource.newMemberSkill")}</div>
            <div className="mt-4 space-y-3">
              <input
                value={form.member_id}
                onChange={(e) => setForm({ ...form, member_id: e.target.value })}
                placeholder="member_id (UUID)"
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <select
                value={form.skill_tag}
                onChange={(e) => setForm({ ...form, skill_tag: e.target.value })}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              >
                <option value="" disabled>
                  {t("resource.skill")}
                </option>
                {tags.map((tg) => (
                  <option key={tg.id} value={tg.id}>
                    {tg.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={5}
                value={form.proficiency}
                onChange={(e) => setForm({ ...form, proficiency: Number(e.target.value) })}
                placeholder={t("resource.proficiency")}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <input
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder={t("resource.role")}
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
  <SkillsView workspaceSlug={params.workspaceSlug} projectId={params.projectId} />
);

export default Page;
