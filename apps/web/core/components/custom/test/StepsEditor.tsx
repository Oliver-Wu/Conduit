/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 步骤结构化编辑器：步骤操作 + 预期结果双列，支持新增/删除/上下移
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "@plane/i18n";

export interface TStepRow {
  order: number;
  action: string;
  expected: string;
}

interface StepsEditorProps {
  steps: TStepRow[];
  onChange: (steps: TStepRow[]) => void;
  readOnly?: boolean;
}

export const StepsEditor = ({ steps, onChange, readOnly = false }: StepsEditorProps) => {
  const { t } = useTranslation();

  const update = (index: number, patch: Partial<TStepRow>) => {
    const next = steps.map((s, i) => (i === index ? Object.assign({}, s, patch) : s));
    onChange(next.map((s, i) => Object.assign({}, s, { order: i + 1 })));
  };

  const remove = (index: number) => {
    onChange(steps.filter((_, i) => i !== index).map((s, i) => Object.assign({}, s, { order: i + 1 })));
  };

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next.map((s, i) => Object.assign({}, s, { order: i + 1 })));
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-xs text-secondary">
        <div>{t("test.stepAction")}</div>
        <div>{t("test.expected")}</div>
        <div />
      </div>
      {steps.map((step, i) => (
        <div key={step.order} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
          <input
            value={step.action}
            onChange={(e) => update(i, { action: e.target.value })}
            placeholder={t("test.stepAction")}
            readOnly={readOnly}
            className="w-full rounded border border-subtle bg-surface-1 px-2 py-1.5 text-sm text-foreground disabled:opacity-60"
          />
          <input
            value={step.expected}
            onChange={(e) => update(i, { expected: e.target.value })}
            placeholder={t("test.expected")}
            readOnly={readOnly}
            className="w-full rounded border border-subtle bg-surface-1 px-2 py-1.5 text-sm text-foreground disabled:opacity-60"
          />
          {!readOnly ? (
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => move(i, -1)} className="text-tertiary hover:text-foreground" aria-label={t("test.moveUp")}>
                <ArrowUp size={14} />
              </button>
              <button type="button" onClick={() => move(i, 1)} className="text-tertiary hover:text-foreground" aria-label={t("test.moveDown")}>
                <ArrowDown size={14} />
              </button>
              <button type="button" onClick={() => remove(i)} className="text-tertiary hover:text-red-600" aria-label={t("test.removeStep")}>
                <Trash2 size={14} />
              </button>
            </div>
          ) : null}
        </div>
      ))}
      {!readOnly ? (
        <button
          type="button"
          onClick={() => onChange([...steps, { order: steps.length + 1, action: "", expected: "" }])}
          className="inline-flex items-center gap-1 rounded border border-subtle px-2 py-1 text-xs text-foreground hover:bg-surface-1"
        >
          <Plus size={12} /> {t("test.addStep")}
        </button>
      ) : null}
    </div>
  );
};
