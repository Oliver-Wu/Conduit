"""测试管理视图导出。"""
from plane.testmanagement.views.plan import TestPlanViewSet, TestSuiteFolderViewSet
from plane.testmanagement.views.case import TestCaseViewSet
from plane.testmanagement.views.execution import TestExecutionViewSet
from plane.testmanagement.views.report import TestReportViewSet

__all__ = [
    "TestPlanViewSet",
    "TestSuiteFolderViewSet",
    "TestCaseViewSet",
    "TestExecutionViewSet",
    "TestReportViewSet",
]
