/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 资源管理主页面（Tabs：分配矩阵 / 技能档案 / 产能规划）
import { useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
// components
import { MatrixView } from "./matrix/page";
import { SkillsView } from "./skills/page";
import { CapacityView } from "./capacity/page";

type ProjectPageProps = {
  params: { workspaceSlug: string; projectId: string };
};

const ResourceManagementPage = observer(({ params }: ProjectPageProps) => {
  const { t } = useTranslation();
  const { workspaceSlug, projectId } = params;
  const [tab, setTab] = useState(0);

  const tabs = [
    { label: t("resource.matrix"), node: <MatrixView workspaceSlug={workspaceSlug} projectId={projectId} /> },
    { label: t("resource.skills"), node: <SkillsView workspaceSlug={workspaceSlug} projectId={projectId} /> },
    { label: t("resource.capacity"), node: <CapacityView workspaceSlug={workspaceSlug} projectId={projectId} /> },
  ];

  return (
    <div className="p-5">
      <div className="text-xl font-bold text-foreground">{t("resource.title")}</div>
      <div className="mt-3 flex gap-1 border-b border-subtle">
        {tabs.map((tb, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setTab(i)}
            className={`px-4 py-2 text-sm ${
              tab === i
                ? "border-b-2 border-primary-500 font-medium text-foreground"
                : "text-secondary hover:text-foreground"
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>
      <div className="mt-4">{tabs[tab].node}</div>
    </div>
  );
});

export default ResourceManagementPage;
