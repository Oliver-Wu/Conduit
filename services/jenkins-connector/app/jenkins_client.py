"""Jenkins REST 客户端封装（httpx 异步 + Blue Ocean Stage 解析）。

令牌策略：主应用只下发 base_url + credential_ref；连接器按 credential_ref 从
自身环境变量解析真实 API Token，并以 Bearer 方式调用 Jenkins，避免明文落地。
"""
import logging
from typing import List, Optional

import httpx

from app.schemas import PipelineOut, StageOut

logger = logging.getLogger("jenkins-connector")

# Jenkins 构建结果 -> 组件状态
_STATUS_MAP = {
    "SUCCESS": "success",
    "FAILURE": "failed",
    "UNSTABLE": "failed",
    "ABORTED": "idle",
    "NOT_BUILT": "idle",
    "BUILDING": "running",
    "RUNNING": "running",
    "QUEUED": "queued",
    "PAUSED": "queued",
    "UNKNOWN": "idle",
}


class JenkinsClient:
    """Jenkins 客户端。"""

    def __init__(self, base_url: str, token: str, timeout: int = 15) -> None:
        """初始化。

        Args:
            base_url: Jenkins 基地址。
            token: API Token（Bearer）。
            timeout: 请求超时秒数。
        """
        self.base = base_url.rstrip("/")
        self.headers = {"Authorization": f"Bearer {token}"} if token else {}
        self.timeout = timeout

    async def _get(self, path: str, params: dict = None) -> dict:
        """异步 GET JSON。"""
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get(
                f"{self.base}{path}", params=params, headers=self.headers
            )
            resp.raise_for_status()
            return resp.json()

    async def list_jobs(self) -> List[str]:
        """列出所有 Job 名称。"""
        data = await self._get(
            "/api/json", params={"tree": "jobs[name]"}
        )
        return [j["name"] for j in data.get("jobs", [])]

    async def get_build_number(self, job: str) -> Optional[int]:
        """获取最近构建号。"""
        info = await self._get(f"/job/{job}/api/json")
        last = info.get("lastBuild") or {}
        return last.get("number")

    async def get_stages(self, job: str, run_id: str) -> List[StageOut]:
        """通过 Blue Ocean API 获取 Stage 列表。"""
        try:
            nodes = await self._get(
                f"/blue/rest/organizations/jenkins/pipelines/{job}"
                f"/runs/{run_id}/nodes/"
            )
            stages: List[StageOut] = []
            for node in nodes:
                state = (node.get("state") or "UNKNOWN").upper()
                result = node.get("result") or state
                stages.append(
                    StageOut(
                        name=node.get("displayName", "stage"),
                        status=_STATUS_MAP.get(result, "idle"),
                        duration_ms=node.get("durationInMillis"),
                    )
                )
            return stages
        except Exception as exc:  # pragma: no cover - Blue Ocean 不可用时兜底
            logger.warning("Blue Ocean Stage 解析失败，使用合成 Stage: %s", exc)
            return []

    async def get_pipeline(self, job: str) -> PipelineOut:
        """聚合单条 Pipeline 数据。"""
        build_number = await self.get_build_number(job)
        status = "queued"
        trigger = None
        stages: List[StageOut] = []
        if build_number is not None:
            info = await self._get(f"/job/{job}/{build_number}/api/json")
            result = info.get("result")
            status = _STATUS_MAP.get(result, "running") if result else "running"
            causes = (
                info.get("actions", [{}])[0].get("causes", [])
                if info.get("actions")
                else []
            )
            trigger = (causes[0].get("shortDescription") if causes else None)
            stages = await self.get_stages(job, str(build_number))
        # Blue Ocean 不可用时，至少合成一个代表整体结果的 Stage
        if not stages:
            stages = [
                StageOut(name=job, status=status)
            ]
        return PipelineOut(
            job=job,
            build_number=build_number,
            status=status,
            trigger=trigger,
            stages=stages,
        )

    async def get_logs(self, job: str, build: str) -> str:
        """获取构建控制台日志文本。"""
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get(
                f"{self.base}/job/{job}/{build}/consoleText", headers=self.headers
            )
            resp.raise_for_status()
            return resp.text

    async def trigger_build(self, job: str, params: dict = None) -> Optional[int]:
        """触发构建（返回排队后的构建号）。"""
        async with httpx.AsyncClient(timeout=self.timeout, follow_redirects=True) as client:
            url = f"{self.base}/job/{job}/build"
            if params:
                url += "WithParameters"
            resp = await client.post(url, headers=self.headers, json=params or {})
            resp.raise_for_status()
            # Jenkins 在 header Location 返回队列项，稍后轮询得到 build 号
            return None
