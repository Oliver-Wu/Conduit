/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试管理主页面（Tabs：测试计划 / 用例库 / 测试报告）
import { useState } from "react";
import { observer } from "mobx-react";
import { useSearchParams } from "react-router";
import { useTranslation } from "@plane/i18n";
// components
import { TestPlansView } from "./plans/page";
import { TestCasesView } from "./cases/page";
import { TestReportsView } from "./reports/page";

type ProjectPageProps = {
  params: { workspaceSlug: string; projectId: string };
};

const TestManagementPage = observer(({ params }: ProjectPageProps) => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const { workspaceSlug, projectId } = params;
  const tabParam = searchParams.get("tab");
  const initialTab = tabParam === "reports" ? 2 : tabParam === "cases" ? 1 : 0;
  const [tab, setTab] = useState(initialTab);

  const tabs = [
    { label: t("test.plans"), node: <TestPlansView workspaceSlug={workspaceSlug} projectId={projectId} /> },
    { label: t("test.cases"), node: <TestCasesView workspaceSlug={workspaceSlug} projectId={projectId} /> },
    { label: t("test.reports"), node: <TestReportsView workspaceSlug={workspaceSlug} projectId={projectId} /> },
  ];

  return (
    <div className="p-5">
      <div className="text-xl font-bold text-foreground">{t("test.title")}</div>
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

export default TestManagementPage;
