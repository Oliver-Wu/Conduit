/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 成员技能档案抽屉
import { X } from "lucide-react";
import { useTranslation } from "@plane/i18n";

export interface TMemberSkillProfile {
  email: string;
  skills: Array<{ skill: string; proficiency: number; role: string }>;
}

interface SkillProfileDrawerProps {
  open: boolean;
  member: TMemberSkillProfile | null;
  onClose: () => void;
}

export const SkillProfileDrawer = ({ open, member, onClose }: SkillProfileDrawerProps) => {
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20" onClick={onClose}>
      <div
        className="h-full w-[420px] overflow-y-auto bg-surface-2 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold text-foreground">{member?.email || "-"}</div>
          <button type="button" className="text-secondary hover:text-foreground" onClick={onClose} aria-label={t("test.close")}>
            <X size={18} />
          </button>
        </div>
        <div className="mt-4 text-sm font-semibold text-foreground">{t("resource.skills")}</div>
        <div className="mt-2 space-y-3">
          {(member?.skills || []).map((s) => (
            <div key={`${s.skill}-${s.role}`} className="rounded border border-subtle p-3">
              <div className="flex items-center justify-between">
                <span className="rounded bg-surface-3 px-2 py-0.5 text-xs text-foreground">{s.skill}</span>
                <span className="text-xs text-secondary">{s.role}</span>
              </div>
              <div className="mt-2 flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <span
                    // eslint-disable-next-line react/no-array-index-key -- fixed 5-dot rating; items have no identity
                    key={idx}
                    className={`h-2 w-2 rounded-full ${idx < s.proficiency ? "bg-accent-primary" : "bg-surface-3"}`}
                  />
                ))}
              </div>
            </div>
          ))}
          {!member?.skills?.length && <div className="text-sm text-secondary">{t("test.noData")}</div>}
        </div>
      </div>
    </div>
  );
};
