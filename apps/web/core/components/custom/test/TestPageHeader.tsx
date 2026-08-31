/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试管理共享页头：标题 + 主操作按钮（常驻、图标 + primary 主色）。
// GUEST 隐藏写入口由调用方控制（action 传 null 即不渲染按钮）。
import type { ReactNode } from "react";

interface TestPageHeaderProps {
  title: string;
  /** 主操作按钮（如「+ 生成报告」）。GUEST 隐藏时传 null。 */
  action?: ReactNode;
}

export const TestPageHeader = ({ title, action }: TestPageHeaderProps) => (
  <div className="mb-3 flex items-center justify-between">
    <div className="text-base font-semibold text-foreground">{title}</div>
    {action ?? null}
  </div>
);

interface PrimaryActionButtonProps {
  onClick: () => void;
  label: string;
  /** 有写权限但业务上不可用（如未选计划）时禁用。 */
  disabled?: boolean;
  /** 禁用时的 tooltip 说明。 */
  tooltip?: string;
}

/** 三页统一的 primary 主按钮（Plus 图标 + 主色 + 常驻）。 */
export const PrimaryActionButton = ({ onClick, label, disabled, tooltip }: PrimaryActionButtonProps) => {
  const button = (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded bg-accent-primary px-3 py-1.5 text-xs font-medium text-on-color hover:bg-accent-primary/80 ${
        disabled ? "cursor-not-allowed opacity-50 hover:bg-accent-primary" : ""
      }`}
    >
      <PlusIcon />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
  if (disabled && tooltip) {
    return (
      <span title={tooltip} className="inline-flex">
        {button}
      </span>
    );
  }
  return button;
};

const PlusIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);
