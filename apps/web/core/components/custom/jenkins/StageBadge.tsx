/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// Jenkins Stage 徽标（✅❌⏳⏸）
import { useTranslation } from "@plane/i18n";
import type { TPipelineStage } from "./PipelineCard";

const STATUS_META: Record<string, { icon: string; color: string }> = {
  success: { icon: "✅", color: "#2e7d32" },
  failed: { icon: "❌", color: "#c62828" },
  running: { icon: "⏳", color: "#1565c0" },
  queued: { icon: "⏸", color: "#757575" },
  idle: { icon: "⚪", color: "#9e9e9e" },
};

interface StageBadgeProps {
  stage: TPipelineStage;
  onClick?: (stage: TPipelineStage) => void;
}

export const StageBadge = ({ stage, onClick }: StageBadgeProps) => {
  const { t } = useTranslation();
  const meta = STATUS_META[stage.status] || STATUS_META.idle;
  return (
    <button
      type="button"
      onClick={() => onClick?.(stage)}
      title={`${stage.name} · ${t(`integrations.status.${stage.status}`)}`}
      className="whitespace-nowrap rounded border px-3 py-2 text-xs"
      style={{ borderColor: meta.color, color: meta.color }}
    >
      {meta.icon} {stage.name}
    </button>
  );
};
