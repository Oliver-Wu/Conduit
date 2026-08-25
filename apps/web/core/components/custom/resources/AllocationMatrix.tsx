/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 分配矩阵（项目 × 成员，负荷% / 总负荷 / 状态标识）
import { useEffect } from "react";
import { useTranslation } from "@plane/i18n";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

const STATUS_STYLE: Record<string, string> = {
  overload: "bg-red-500/10 text-red-600",
  idle: "bg-green-500/10 text-green-600",
  normal: "bg-surface-3 text-foreground",
};

interface AllocationMatrixProps {
  workspaceSlug: string;
  projectId: string;
  onMemberClick?: (memberId: string) => void;
}

export const AllocationMatrix = ({ workspaceSlug, projectId, onMemberClick }: AllocationMatrixProps) => {
  const { t } = useTranslation();
  const custom = useCustom();

  useEffect(() => {
    void custom.fetchMatrix(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  if (custom.matrix.isLoading) return <div className="text-sm text-secondary">{t("test.loading")}</div>;
  const data = custom.matrix.data as any;
  if (!data) return null;

  const projects = data.projects || [];
  const members = data.members || [];

  return (
    <div>
      <div className="text-sm font-semibold text-foreground">{t("resource.matrix")}</div>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="border-b border-subtle text-left text-secondary">
            <th className="py-2 pr-4">{t("resource.members")}</th>
            {projects.map((p: any) => (
              <th key={p.id} className="py-2 pr-4">
                {p.name}
              </th>
            ))}
            <th className="py-2 pr-4">{t("resource.totalLoad")}</th>
            <th className="py-2">{t("resource.status")}</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m: any) => (
            <tr
              key={m.member_id}
              className="cursor-pointer border-b border-subtle hover:bg-surface-1"
              onClick={() => onMemberClick?.(m.member_id)}
            >
              <td className="py-2 pr-4 text-foreground">{m.email || m.member_id}</td>
              {projects.map((p: any) => (
                <td key={p.id} className="py-2 pr-4 text-secondary">
                  {m.allocations?.[p.id] != null ? `${m.allocations[p.id]}%` : "0%"}
                </td>
              ))}
              <td className="py-2 pr-4 font-medium text-foreground">{m.total_load}%</td>
              <td className="py-2">
                <span className={`rounded px-2 py-0.5 text-xs ${STATUS_STYLE[m.status] || STATUS_STYLE.normal}`}>
                  {t(`resource.${m.status}`)}
                </span>
              </td>
            </tr>
          ))}
          {!members.length && (
            <tr>
              <td colSpan={projects.length + 3} className="py-4 text-center text-secondary">
                {t("test.noData")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
