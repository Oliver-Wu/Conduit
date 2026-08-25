"""v2.1：为 TestReport 增加 name / remark / include_trend 字段。"""
from django.db import migrations, models


class Migration(migrations.Migration):
    """测试报告命名支持（一次到位）。"""

    dependencies = [
        ("testmanagement", "0002_testreport_distributions_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="testreport",
            name="name",
            field=models.CharField(
                blank=True, default="", max_length=255, verbose_name="报告名称"
            ),
        ),
        migrations.AddField(
            model_name="testreport",
            name="remark",
            field=models.TextField(blank=True, default="", verbose_name="备注"),
        ),
        migrations.AddField(
            model_name="testreport",
            name="include_trend",
            field=models.BooleanField(default=True, verbose_name="包含趋势折线"),
        ),
    ]
