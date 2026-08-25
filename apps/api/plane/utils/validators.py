"""通用 DRF 校验器。

修复说明（QA P1-7 / P0-3 / P0-4 / P1-5）：
Plane 自研资源/集成模块的 project 字段按约定「端点级 required=False，由 URL
project_id 注入」，而 DRF 默认 UniqueTogetherValidator 会强制 unique_together
集合内所有字段 required（enforce_required_fields），导致前端不传 project 时
返回 400 `project: This field is required.`。

本模块提供 OptionalProjectUniqueTogetherValidator：
- 只强制集合内 required=True 的字段（project 例外，允许缺省）；
- project 缺失时跳过查重（由数据库 unique_together 约束兜底）；
- project 在场时正常查重，重复创建仍返回 400 unique；
- 按 source 计算 checked_values，兼容「字段名 != source」的写法
  （如 AllocationWriteSerializer 的 project_id -> project / member_id -> member）。
"""
from rest_framework.exceptions import ValidationError
from rest_framework.validators import UniqueTogetherValidator, qs_exists


class OptionalProjectUniqueTogetherValidator(UniqueTogetherValidator):
    """project 可缺省的 unique_together 校验器（project 由 URL 注入）。"""

    def enforce_required_fields(self, attrs, serializer):
        """仅强制 unique_together 集合内 required=True 的字段。

        Args:
            attrs: 待校验字段字典（键为 source）。
            serializer: 当前序列化器实例。
        """
        if serializer.instance is not None:
            return
        missing_items = {
            field_name: self.missing_message
            for field_name in self.fields
            if serializer.fields[field_name].source not in attrs
            and serializer.fields[field_name].required
        }
        if missing_items:
            raise ValidationError(missing_items, code="required")

    def __call__(self, attrs, serializer):
        """project 缺失时跳过查重，避免 filter_queryset 因缺少字段崩溃。

        Args:
            attrs: 待校验字段字典（键为 source）。
            serializer: 当前序列化器实例。
        """
        self.enforce_required_fields(attrs, serializer)

        sources = [
            serializer.fields[field_name].source for field_name in self.fields
        ]
        if serializer.instance is None and not set(sources).issubset(attrs):
            # project 由 URL 注入，创建时缺失属正常；DB unique_together 约束兜底。
            return

        queryset = self.filter_queryset(attrs, self.queryset, serializer)
        queryset = self.exclude_current_instance(
            attrs, queryset, serializer.instance
        )

        if serializer.instance is None:
            checked_values = [
                attrs[source] for source in sources if source in attrs
            ]
        else:
            checked_values = [
                attrs[source]
                for source in sources
                if source in attrs
                and attrs[source] != getattr(serializer.instance, source)
            ]

        if checked_values and None not in checked_values and qs_exists(queryset):
            field_names = ", ".join(self.fields)
            raise ValidationError(
                self.message.format(field_names=field_names), code="unique"
            )
