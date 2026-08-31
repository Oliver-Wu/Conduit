/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// Jenkins 集成页（实例配置 + 流水线组件化展示 + 触发构建 + 日志下钻）
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { PipelineCard } from "@/components/custom/jenkins/PipelineCard";
import { BuildLogDrawer } from "@/components/custom/jenkins/BuildLogDrawer";
// hooks
import { useCustom } from "@/hooks/store/use-custom";

type ProjectPageProps = {
  params: { workspaceSlug: string; projectId: string };
};

const JenkinsIntegrationPage = observer(({ params }: ProjectPageProps) => {
  const { t } = useTranslation();
  const { workspaceSlug, projectId } = params;
  const custom = useCustom();
  const [instanceId, setInstanceId] = useState<string>("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", base_url: "", credential_ref: "" });
  const [logState, setLogState] = useState<{ open: boolean; job: string; stage: { name: string } | null }>({
    open: false,
    job: "",
    stage: null,
  });

  useEffect(() => {
    void custom.fetchJenkinsInstances(workspaceSlug, projectId);
  }, [workspaceSlug, projectId, custom]);

  useEffect(() => {
    if (instanceId) {
      void custom.fetchJenkinsJobs(workspaceSlug, projectId, instanceId);
    }
  }, [workspaceSlug, projectId, instanceId, custom]);

  const onAddInstance = async () => {
    await custom.createJenkinsInstance(workspaceSlug, projectId, form);
    setOpen(false);
    setForm({ name: "", base_url: "", credential_ref: "" });
  };

  const instances = custom.jenkinsInstances.data as any[];
  const jobs = custom.jenkinsJobs.data as any[];

  return (
    <div className="p-5">
      <div className="flex items-center justify-between">
        <div className="text-xl font-bold text-foreground">{t("integrations.jenkins")}</div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => instanceId && custom.fetchJenkinsJobs(workspaceSlug, projectId, instanceId)}
            className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
          >
            {t("integrations.refresh")}
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
          >
            {t("integrations.addInstance")}
          </button>
        </div>
      </div>

      <select
        value={instanceId}
        onChange={(e) => setInstanceId(e.target.value)}
        className="mb-3 mt-3 min-w-60 rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
      >
        <option value="" disabled>
          {t("integrations.instance")}
        </option>
        {instances.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name}
          </option>
        ))}
      </select>

      {instanceId &&
        (jobs.length ? (
          jobs.map((p) => (
            <PipelineCard
              key={p.job}
              pipeline={p}
              onStageClick={(stage, job) => setLogState({ open: true, job, stage })}
            />
          ))
        ) : (
          <div className="text-sm text-secondary">{t("integrations.noInstance")}</div>
        ))}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20" onClick={() => setOpen(false)}>
          <div className="w-[380px] rounded-md bg-surface-2 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-base font-semibold text-foreground">{t("integrations.addInstance")}</div>
            <div className="mt-4 space-y-3">
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t("integrations.instanceName")}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <input
                value={form.base_url}
                onChange={(e) => setForm({ ...form, base_url: e.target.value })}
                placeholder={t("integrations.baseUrl")}
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
              <input
                value={form.credential_ref}
                onChange={(e) => setForm({ ...form, credential_ref: e.target.value })}
                placeholder="env:JENKINS_PROD_TOKEN"
                className="w-full rounded border border-subtle bg-surface-1 px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded border border-subtle px-3 py-1.5 text-xs text-foreground hover:bg-surface-1"
              >
                {t("integrations.cancel")}
              </button>
              <button
                type="button"
                onClick={onAddInstance}
                className="rounded bg-accent-primary px-3 py-1.5 text-xs text-on-color hover:bg-accent-primary/80"
              >
                {t("integrations.create")}
              </button>
            </div>
          </div>
        </div>
      )}

      <BuildLogDrawer
        open={logState.open}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        instance={instanceId}
        job={logState.job}
        stage={logState.stage}
        onClose={() => setLogState({ ...logState, open: false })}
      />
    </div>
  );
});

export default JenkinsIntegrationPage;
