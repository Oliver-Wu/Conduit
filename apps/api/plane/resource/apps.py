"""资源管理 AppConfig。"""
from django.apps import AppConfig


class ResourceConfig(AppConfig):
    """资源管理应用配置。"""

    name = "plane.resource"
    label = "resource"
    verbose_name = "资源管理"
    default_auto_field = "django.db.models.BigAutoField"
