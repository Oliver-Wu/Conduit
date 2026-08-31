"""连接器状态缓存（Redis 优先，内存兜底）。"""
import json
import logging
import os
from typing import Optional

logger = logging.getLogger("jenkins-connector")


class Cache:
    """Pipeline 状态缓存，可选 Redis，否则进程内字典。"""

    def __init__(self, redis_url: str = "") -> None:
        self._memory: dict = {}
        self._redis = None
        if redis_url:
            try:
                import redis

                self._redis = redis.from_url(redis_url, decode_responses=True)
            except Exception as exc:  # pragma: no cover
                logger.warning("Redis 不可用，回退内存缓存: %s", exc)
                self._redis = None

    def get(self, key: str) -> Optional[object]:
        """读取缓存。"""
        if self._redis:
            try:
                raw = self._redis.get(key)
                return json.loads(raw) if raw else None
            except Exception:  # pragma: no cover
                pass
        return self._memory.get(key)

    def set(self, key: str, value: object, ttl: int = 60) -> None:
        """写入缓存。"""
        if self._redis:
            try:
                self._redis.set(key, json.dumps(value, default=str), ex=ttl)
                return
            except Exception:  # pragma: no cover
                pass
        self._memory[key] = value

    def make_key(self, instance: str, job: str) -> str:
        """生成缓存键。"""
        return f"jenkins:{instance}:{job}"


cache = Cache(os.getenv("REDIS_URL", ""))
