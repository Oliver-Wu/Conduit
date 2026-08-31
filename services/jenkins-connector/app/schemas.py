"""Jenkins 连接器 Pydantic 响应模型。"""
from typing import List, Optional

from pydantic import BaseModel


class InstanceRequest(BaseModel):
    """主应用下发的实例连接信息（不携带明文 Token）。"""

    base_url: str
    credential_ref: str


class StageOut(BaseModel):
    """流水线 Stage 组件数据。"""

    name: str
    status: str  # success | failed | running | queued | idle
    duration_ms: Optional[int] = None
    log: Optional[str] = None


class PipelineOut(BaseModel):
    """单条 Pipeline（Job）及其 Stage 组件。"""

    job: str
    build_number: Optional[int] = None
    status: str  # success | failed | running | queued
    trigger: Optional[str] = None
    stages: List[StageOut] = []


class LogOut(BaseModel):
    """构建日志输出。"""

    job: str
    build: str
    log: str
    truncated: bool = False


class BuildOut(BaseModel):
    """触发构建响应。"""

    job: str
    build_number: Optional[int] = None
    queued: bool = True
