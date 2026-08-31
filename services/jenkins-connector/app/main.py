"""Jenkins 连接器 FastAPI 入口。

对外仅接受主应用 proxy 转发（Bearer JENKINS_SERVICE_TOKEN），不直接暴露给前端。
提供：/jobs（拉取 Pipeline 列表与 Stage）、/jobs/{name}/build（触发）、
/jobs/{name}/logs（日志）。状态默认轮询缓存（见 config.poll_interval）。
"""
import logging
from typing import List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.responses import JSONResponse

from app.cache import cache
from app.config import settings
from app.jenkins_client import JenkinsClient
from app.schemas import (
    BuildOut,
    InstanceRequest,
    LogOut,
    PipelineOut,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("jenkins-connector")

app = FastAPI(title="Plane Jenkins Connector", version="1.0.0")


async def verify_service_token(
    authorization: str = Header(default=""),
) -> None:
    """校验内部 service token（主应用 proxy 转发时携带）。"""
    token = authorization.replace("Bearer ", "")
    if not settings.service_token or token != settings.service_token:
        raise HTTPException(status_code=401, detail="无效的服务令牌")


def _client_for(req: InstanceRequest) -> JenkinsClient:
    """根据实例请求构造 Jenkins 客户端（按需解析真实 Token）。"""
    token = settings.resolve_token(req.credential_ref)
    return JenkinsClient(req.base_url, token, settings.request_timeout)


@app.get("/health")
async def health() -> dict:
    """健康检查。"""
    return {"status": "ok"}


@app.post("/resolve", include_in_schema=False)
async def resolve_cached() -> dict:
    """占位：预留缓存管理端点。"""
    return {"ok": True}


@app.get(
    "/jobs",
    response_model=List[PipelineOut],
    dependencies=[Depends(verify_service_token)],
)
async def list_jobs(
    instance: str = Query(..., description="Jenkins 实例名"),
    body: Optional[InstanceRequest] = None,
) -> List[PipelineOut]:
    """拉取 Job / Pipeline 列表与状态（组件化展示数据源）。

    实例连接信息由主应用 proxy 通过 JSON body 下发。
    """
    req = body or InstanceRequest(base_url="", credential_ref=instance)
    client = _client_for(req)
    try:
        jobs = await client.list_jobs()
        pipelines: List[PipelineOut] = []
        for job in jobs:
            key = cache.make_key(instance, job)
            cached = cache.get(key)
            if cached:
                pipelines.append(PipelineOut(**cached))
                continue
            pipe = await client.get_pipeline(job)
            cache.set(key, pipe.model_dump(), ttl=settings.poll_interval)
            pipelines.append(pipe)
        return pipelines
    except Exception as exc:  # pragma: no cover
        logger.exception("拉取 Jenkins Job 失败")
        raise HTTPException(status_code=502, detail=f"Jenkins 调用失败: {exc}")


@app.post(
    "/jobs/{name}/build",
    response_model=BuildOut,
    dependencies=[Depends(verify_service_token)],
)
async def trigger_build(name: str, body: InstanceRequest) -> BuildOut:
    """触发 Jenkins 构建（P1 功能，预留）。"""
    client = _client_for(body)
    try:
        await client.trigger_build(name)
        return BuildOut(job=name, queued=True)
    except Exception as exc:  # pragma: no cover
        logger.exception("触发构建失败")
        raise HTTPException(status_code=502, detail=f"构建触发失败: {exc}")


@app.get(
    "/jobs/{name}/logs",
    response_model=LogOut,
    dependencies=[Depends(verify_service_token)],
)
async def get_logs(
    name: str,
    build: str = Query("lastBuild"),
    body: Optional[InstanceRequest] = None,
) -> LogOut:
    """获取构建控制台日志（下钻）。"""
    req = body or InstanceRequest(base_url="", credential_ref=name)
    client = _client_for(req)
    try:
        log_text = await client.get_logs(name, build)
        truncated = len(log_text) > 20000
        return LogOut(
            job=name,
            build=build,
            log=log_text[:20000] if truncated else log_text,
            truncated=truncated,
        )
    except Exception as exc:  # pragma: no cover
        logger.exception("获取日志失败")
        raise HTTPException(status_code=502, detail=f"日志获取失败: {exc}")
