"""Jenkins 连接器配置（环境变量）。"""
import os


class Settings:
    """服务配置。"""

    def __init__(self) -> None:
        self.service_token = os.getenv("JENKINS_SERVICE_TOKEN", "change-me-in-prod")
        self.redis_url = os.getenv("REDIS_URL", "")
        self.poll_interval = int(os.getenv("JENKINS_CONNECTOR_POLL_INTERVAL", "30"))
        self.request_timeout = int(os.getenv("JENKINS_REQUEST_TIMEOUT", "15"))

    def resolve_token(self, credential_ref: str) -> str:
        """根据 credential_ref 解析真实 Token。

        credential_ref 形如 `env:JENKINS_PROD_TOKEN`，表示 Token 取自同名环境变量。
        这样主应用仅保存引用，不保存明文。

        Args:
            credential_ref: 凭据引用字符串。

        Returns:
            str: 真实 Token（来自环境变量，不存在则返回空串）。
        """
        if credential_ref.startswith("env:"):
            return os.getenv(credential_ref[len("env:") :], "")
        # 直接作为环境变量名兜底
        return os.getenv(credential_ref, "")


settings = Settings()
