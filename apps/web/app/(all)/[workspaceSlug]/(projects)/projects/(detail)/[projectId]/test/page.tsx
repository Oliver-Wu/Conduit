/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试管理主页面（Tabs：测试计划 / 用例库 / 执行看板 / 测试报告）
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useSearchParams, useNavigate } from "react-router";
import { useTranslation } from "@plane/i18n";
// components
import { TestPlansView } from "./plans/page";
import { TestCasesView } from "./cases/page";
import { TestExecuteView } from "./execution/page";
import { TestReportsView } from "./reports/page";

type ProjectPageProps = {
  params: { workspaceSlug: string; projectId: string };
};

const tabIndexFromParam = (s: string | null): number =>
  s === "cases" ? 1 : s === "execute" ? 2 : s === "reports" ? 3 : 0;

const TestManagementPage = observer(({ params }: ProjectPageProps) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { workspaceSlug, projectId } = params;
  const tabParam = searchParams.get("tab");
  const planIdParam = searchParams.get("planId") || "";

  // URL 是 Tab 的单一真相来源：?tab= 变化时立即同步激活的 Tab。
  const [tab, setTab] = useState(tabIndexFromParam(tabParam));
  useEffect(() => {
    setTab(tabIndexFromParam(tabParam));
  }, [tabParam]);

  // 计划页「去执行」回调：切到执行看板并自动选中该计划。
  const onExecutePlan = (planId: string) => {
    navigate(`?tab=execute&planId=${planId}`);
  };

  const onTabClick = (i: number) => {
    // 手动切换 Tab 同步 URL（并清空残留的 planId），保持 URL 为单一真相来源。
    if (i === 0) setSearchParams({}, { replace: true });
    else {
      const key = i === 1 ? "cases" : i === 2 ? "execute" : "reports";
      setSearchParams({ tab: key }, { replace: true });
    }
    setTab(i);
  };

  const tabs = [
    { label: t("test.plans"), node: <TestPlansView workspaceSlug={workspaceSlug} projectId={projectId} onExecutePlan={onExecutePlan} /> },
    { label: t("test.cases"), node: <TestCasesView workspaceSlug={workspaceSlug} projectId={projectId} /> },
    { label: t("test.executeBoard"), node: <TestExecuteView workspaceSlug={workspaceSlug} projectId={projectId} initialPlanId={planIdParam} /> },
    { label: t("test.reports"), node: <TestReportsView workspaceSlug={workspaceSlug} projectId={projectId} initialPlanId={planIdParam} /> },
  ];

  return (
    <div className="p-5">
      <div className="text-xl font-bold text-foreground">{t("test.title")}</div>
      <div className="mt-3 flex gap-1 border-b border-subtle">
        {tabs.map((tb, i) => (
          <button
            key={tb.label}
            type="button"
            onClick={() => onTabClick(i)}
            className={`px-4 py-2 text-sm ${
              tab === i
                ? "border-b-2 border-accent-primary font-medium text-foreground"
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
