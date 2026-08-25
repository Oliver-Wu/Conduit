/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// 测试管理模块写权限判断（T13 GUEST 只读）。
// 沿用 Plane 现有 `useUserPermissions` + `allowPermissions` 模式（与 cycles/issues 等模块一致），
// 不新建权限模型：ADMIN / MEMBER 可写，GUEST 只读。
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
// hooks
import { useUserPermissions } from "@/hooks/store/user";

/**
 * 当前用户是否可在指定项目内执行测试管理写操作（新建/编辑/删除/分配/执行提交/导出等）。
 * @param workspaceSlug 工作区 slug（缺省时取当前路由）
 * @param projectId 项目 id（缺省时取当前路由）
 * @returns true 表示可写（ADMIN/MEMBER），false 表示只读（GUEST）
 */
export const useTestWritePermission = (workspaceSlug?: string, projectId?: string): boolean => {
  const { allowPermissions } = useUserPermissions();
  return allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.PROJECT,
    workspaceSlug,
    projectId
  );
};
