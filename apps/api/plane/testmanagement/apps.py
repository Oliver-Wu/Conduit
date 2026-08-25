"""测试管理 AppConfig。"""
from django.apps import AppConfig


class TestManagementConfig(AppConfig):
    """测试管理应用配置。"""

    name = "plane.testmanagement"
    label = "testmanagement"
    verbose_name = "测试管理"
    default_auto_field = "django.db.models.BigAutoField"
