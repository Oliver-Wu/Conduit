"""集成应用 AppConfig。"""
from django.apps import AppConfig


class IntegrationsConfig(AppConfig):
    """集成应用配置。"""

    name = "plane.integrations"
    label = "integrations"
    verbose_name = "集成"
    default_auto_field = "django.db.models.BigAutoField"
