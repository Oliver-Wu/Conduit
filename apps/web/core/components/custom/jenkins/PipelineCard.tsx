/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// Jenkins 流水线卡片（组件化展示 Job + Stage 状态）
import { useTranslation } from "@plane/i18n";
// components
import { StageBadge } from "./StageBadge";

export interface TPipelineStage {
  name: string;
  status: string;
  duration_ms?: number | null;
}

export interface TPipeline {
  job: string;
  build_number?: number | null;
  status: string;
  trigger?: string | null;
  stages: TPipelineStage[];
}

interface PipelineCardProps {
  pipeline: TPipeline;
  onStageClick?: (stage: TPipelineStage, job: string) => void;
}

const STATUS_STYLE: Record<string, string> = {
  failed: "bg-red-500/10 text-red-600",
  success: "bg-green-500/10 text-green-600",
  running: "bg-blue-500/10 text-blue-600",
  queued: "bg-surface-3 text-foreground",
};

export const PipelineCard = ({ pipeline, onStageClick }: PipelineCardProps) => {
  const { t } = useTranslation();
  const statusLabel = t(`integrations.status.${pipeline.status}`);
  return (
    <div className="mb-3 rounded-md border border-subtle bg-surface-2 p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-foreground">
          {t("integrations.job")}: {pipeline.job} #{pipeline.build_number ?? "-"}
        </div>
        <span className={`rounded px-2 py-0.5 text-xs ${STATUS_STYLE[pipeline.status] || STATUS_STYLE.queued}`}>
          {statusLabel}
        </span>
      </div>
      <div className="mt-1 text-xs text-secondary">
        {t("integrations.trigger")}：{pipeline.trigger || "-"}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {(pipeline.stages || []).map((s) => (
          <StageBadge
            key={s.name}
            stage={s}
            onClick={onStageClick ? (stage) => onStageClick(stage, pipeline.job) : undefined}
          />
        ))}
      </div>
    </div>
  );
};
