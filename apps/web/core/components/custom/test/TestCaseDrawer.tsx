/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试用例详情抽屉
import { X } from "lucide-react";
import { useTranslation } from "@plane/i18n";

export interface TTestCaseDetail {
  title: string;
  preconditions?: string;
  steps?: Array<{ order: number; action: string; expected: string }>;
  expected_result?: string;
  priority?: string;
  case_type?: string;
  version?: string;
  labels?: Array<{ label: string }>;
}

interface TestCaseDrawerProps {
  open: boolean;
  caseObj: TTestCaseDetail | null;
  onClose: () => void;
}

export const TestCaseDrawer = ({ open, caseObj, onClose }: TestCaseDrawerProps) => {
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20" onClick={onClose}>
      <div
        className="h-full w-[480px] overflow-y-auto bg-surface-2 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold text-foreground">{caseObj?.title || "-"}</div>
          <button type="button" className="text-secondary hover:text-foreground" onClick={onClose} aria-label={t("test.close")}>
            <X size={18} />
          </button>
        </div>
        <div className="mt-3 space-y-2 text-sm text-secondary">
          <div>
            {t("test.preconditions")}：{caseObj?.preconditions || "-"}
          </div>
          <div>
            {t("test.expectedResult")}：{caseObj?.expected_result || "-"}
          </div>
          <div>
            {t("test.priority")}：{caseObj?.priority || "-"} ｜ {t("test.caseType")}：
            {caseObj?.case_type || "-"} ｜ {t("test.version")}：{caseObj?.version || "-"}
          </div>
        </div>
        {caseObj?.labels?.length ? (
          <div className="mt-3 flex flex-wrap gap-1">
            {caseObj.labels.map((l) => (
              <span key={l.label} className="rounded bg-surface-3 px-2 py-0.5 text-xs text-foreground">
                {l.label}
              </span>
            ))}
          </div>
        ) : null}
        <div className="mt-4 text-sm font-semibold text-foreground">{t("test.steps")}</div>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-secondary">
          {(caseObj?.steps || []).map((s) => (
            <li key={s.order}>
              {s.action} → {s.expected}
            </li>
          ))}
          {!caseObj?.steps?.length && <li>{t("test.noData")}</li>}
        </ol>
      </div>
    </div>
  );
};
