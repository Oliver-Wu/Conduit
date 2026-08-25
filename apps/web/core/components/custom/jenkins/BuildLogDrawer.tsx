/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// Jenkins 构建日志抽屉（下钻）
import { useEffect } from "react";
import { X } from "lucide-react";
import { useTranslation } from "@plane/i18n";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

interface BuildLogDrawerProps {
  open: boolean;
  workspaceSlug: string;
  projectId: string;
  instance: string;
  job: string;
  stage: { name: string } | null;
  build?: string;
  onClose: () => void;
}

export const BuildLogDrawer = ({
  open,
  workspaceSlug,
  projectId,
  instance,
  job,
  stage,
  build = "lastBuild",
  onClose,
}: BuildLogDrawerProps) => {
  const { t } = useTranslation();
  const custom = useCustom();

  useEffect(() => {
    if (open && job && instance) {
      void custom.fetchJenkinsLogs(workspaceSlug, projectId, instance, job, build);
    }
  }, [open, job, instance, build, workspaceSlug, projectId, custom]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20" onClick={onClose}>
      <div
        className="h-full w-[560px] overflow-y-auto bg-surface-2 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold text-foreground">
            {job} · {stage?.name || "-"}
          </div>
          <button type="button" className="text-secondary hover:text-foreground" onClick={onClose} aria-label={t("test.close")}>
            <X size={18} />
          </button>
        </div>
        <pre className="mt-3 max-h-[70vh] overflow-auto rounded bg-[#1e1e1e] p-3 text-xs leading-relaxed text-[#d4d4d4]">
          {(custom.jenkinsLogs.data as any)?.log || t("test.noData")}
        </pre>
      </div>
    </div>
  );
};
