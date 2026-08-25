"""第三方集成（复用 GitHub/GitLab + 新增 Jenkins 代理）。

GitHub/GitLab 复用 Plane 原生 `plane.db.models.integration` 与既有 OAuth/Webhook
实现；本应用仅新增 Jenkins 实例配置模型与主应用侧代理转发视图。
"""
