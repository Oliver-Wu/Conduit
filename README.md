<br />

<p align="center">
  <img src="https://media.docs.plane.so/logo/plane_github_readme.png" alt="Plane Logo" width="320">
</p>
<p align="center"><b>Plane Fork · 测试管理增强版</b></p>

> ⚠️ **本项目基于 [Plane](https://github.com/makeplane/plane)（makeplane/plane）修改而来。**
> This repository is a modified fork of [Plane](https://github.com/makeplane/plane) by makeplane.

---

## 项目来源 / Origin

本仓库从 Plane 上游派生（基线 commit `e056bbf9…`），在其开源项目管理系统的能力之上**新增了测试管理（Test Management）模块**，并对工程化与本地化做了适配。Plane 原有的项目 / 周期 / 模块 / 视图 / 页面 / 分析等核心能力均被保留。

| 项目 | 地址 |
| --- | --- |
| 上游官网 | https://plane.so |
| 上游源码 | https://github.com/makeplane/plane |
| 上游文档 | https://docs.plane.so |

---

## 本 Fork 的修改说明 / What's changed

相比上游 Plane，本分支主要新增与调整如下内容：

### 1. 测试管理模块（Test Management）v2 / v2.1
- **后端**：新增 Django 应用 `testmanagement`。数据模型 `TestCase` / `PlanCase` / `TestPlan` / `TestExecution` / `TestReport`，配套 Serializers、Services（`report_generator`、`issue_bridge`）与 Views（case / plan / execution / report），并暴露聚合接口 `GET test-plans/{pk}/report/`。
- **前端**：在 `apps/web` 中新增 `custom/test` 组件群，采用 **4 个 Tab 的信息架构（IA）：计划 / 用例 / 执行 / 报告**。
- **报告 Tab**：采用「实时聚合」模式（复用 `ReportSummary`），快照功能降级为「保存快照」+ 可折叠的历史记录，避免冗余存储。
- **国际化**：新增 i18n `test` 命名空间（`en` / `zh-CN` 的 `test.json`），侧边栏入口与 core 路由已接入；配套的自定义 store / service / hooks 同步落地。

### 2. 本地化与演示
- 内置**中文演示账号**（见下方「演示账号」），用于快速体验测试管理模块。
- 补充中文邮件模板（`forgot_password_zh_cn`、`invite_zh_cn`）；仓库另含 `integrations` / `resource` 等能力域与 `deployments/custom` 自定义部署配置（按分支 / 需求裁剪，部分未在本 PR 范围内）。

### 3. 工程化调整（内部 / Dev）
- 提交前钩子（pre-commit）改为**直接调用 `oxlint --deny-warnings`**：去除 `pnpm lint-staged` 的 Workspace 解析开销，并规避 Next.js 路由括号路径（`(all)` / `[workspaceSlug]`）在 Windows 下的 shell 解析问题，保持「零告警」门禁。
- 已移除 `oxfmt`；本分支保持测试模块自包含（未在本 PR 引入 resource / integrations / jenkins 等未关联改动）。

> **提交规范**：本仓库遵循「特性分支 → PR → 合 main」的严格 GitHub 工作流，且**不跳过 Git Hooks**。本分支仅提交测试管理相关改动，其余 WIP 模块不在此 PR 范围内。

---

## 演示账号 / Demo Accounts

本 fork 内置以下演示账号，用于快速体验**测试管理模块（Test Management）**。启动后访问 `http://localhost:3000`，选择「邮箱密码登录」即可。

| 职能 | 邮箱 | 密码 | 项目角色 |
| --- | --- | --- | --- |
| 管理员 | admin@plane.local | `Plane@2026!Demo` | ADMIN（两个演示项目均为管理员） |
| 产品经理 | pm@plane.local | `Plane@2026!Demo` | MEMBER |
| 项目经理 | po@plane.local | `Plane@2026!Demo` | MEMBER |
| 开发工程师 | dev@plane.local | `Plane@2026!Demo` | MEMBER |
| 测试工程师 | qa@plane.local | `Plane@2026!Demo` | MEMBER |

> **说明**：Plane 仅有三种项目级角色（ADMIN / MEMBER / GUEST）。上述职能账号均为 MEMBER（可写），管理员为 ADMIN；差异体现在显示名与邮箱，而非系统权限划分。演示密码仅用于本地体验，**请勿用于生产环境**。

---

## 技术栈 / Built with

[![React Router](https://img.shields.io/badge/-React%20Router-CA4245?logo=react-router&style=for-the-badge&logoColor=white)](https://reactrouter.com/)
[![Django](https://img.shields.io/badge/Django-092E20?style=for-the-badge&logo=django&logoColor=green)](https://www.djangoproject.com/)
[![Node JS](https://img.shields.io/badge/node.js-339933?style=for-the-badge&logo=Node.js&logoColor=white)](https://nodejs.org/en)

- **前端**：React + React Router + Vite + TypeScript + MobX
- **后端**：Django + Django REST Framework + PostgreSQL + Redis
- **包管理**：pnpm workspace

---

## 本地开发 / Local Development

本地构建与提交流程请参考 [CONTRIBUTING](./CONTRIBUTING.md)（沿用上游约定）。如需本地自托管部署，可参照 Plane 官方 [Self-hosting 文档](https://developers.plane.so/self-hosting/overview)。

---

## 开源协议 / License

本项目**完整沿用上游 Plane 的开源协议：**

- **GNU Affero General Public License v3.0（AGPL-3.0）**

作为基于 Plane 的修改版本，请特别关注以下合规要点：

1. **派生声明**：依据 AGPL-3.0 第 5 条，本仓库已在显著位置标注「基于 Plane 修改而来」及修改说明，并保留上游版权声明与 NOTICE。
2. **整体授权（第 5(c) 条）**：本项目全部代码（含新增的测试管理模块）作为一个整体，在 AGPL-3.0 下向所有获取副本者授权，**不得改用其他许可证**。
3. **网络使用条款（第 13 条，AGPL 核心）**：若你将本修改版本以**网络服务**形式（SaaS、供他人访问的内网部署等）对外提供，必须向使用该服务的用户提供**对应源代码**的获取途径（如公开仓库或源码下载链接）。这是 AGPL 与 GPL 的关键区别，务必遵守。
4. **第三方依赖**：项目依赖大量第三方开源组件（React、Django、Vite 等），各自遵循其原生许可证（多为 MIT / Apache-2.0 / BSD 等）；这些依赖的许可证不因本项目采用 AGPL-3.0 而改变，使用时请一并遵守。
5. **上游版权**：保留 makeplane/plane 原有版权与贡献者声明；本 fork 的修改部分以「基于 Plane 修改」标注。

完整许可证文本见仓库根目录 [LICENSE.txt](./LICENSE.txt)。
