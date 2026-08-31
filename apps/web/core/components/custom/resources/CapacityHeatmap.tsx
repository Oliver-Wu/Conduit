/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 产能热力图（按占用比例着色 绿→黄→红）
import { useEffect } from "react";
import { useTranslation } from "@plane/i18n";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

function heatColor(occupied: number, available: number): string {
  if (!available) return "#eeeeee";
  const ratio = Math.min(1, occupied / available);
  if (ratio >= 1) return "#ef5350";
  if (ratio >= 0.7) return "#ffca28";
  return "#66bb6a";
}

interface CapacityHeatmapProps {
  workspaceSlug: string;
  projectId: string;
}

export const CapacityHeatmap = ({ workspaceSlug, projectId }: CapacityHeatmapProps) => {
  const { t } = useTranslation();
  const custom = useCustom();

  useEffect(() => {
    void custom.fetchCapacity(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  if (custom.capacity.isLoading) return <div className="text-sm text-secondary">{t("test.loading")}</div>;
  const rows = (custom.capacity.data as any[]) || [];

  return (
    <div>
      <div className="text-sm font-semibold text-foreground">{t("resource.heatmap")}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {rows.map((c) => (
          <div
            key={c.id}
            title={`${c.member_email} ${c.start_date}~${c.end_date}`}
            className="flex h-16 w-16 items-center justify-center rounded text-xs font-medium text-on-color"
            style={{ backgroundColor: heatColor(c.occupied_days, c.available_days) }}
          >
            {c.available_days}d
          </div>
        ))}
        {!rows.length && <div className="text-sm text-secondary">{t("test.noData")}</div>}
      </div>
    </div>
  );
};
