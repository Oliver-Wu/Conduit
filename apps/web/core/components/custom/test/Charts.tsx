/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */
/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// recharts 图表封装：结果分布环形图 + 按优先级/类型条形图
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTranslation } from "@plane/i18n";

const RESULT_COLORS: Record<string, string> = {
  passed: "#10b981",
  failed: "#ef4444",
  blocked: "#f59e0b",
  skipped: "#94a3b8",
  na: "#64748b",
};

export interface TPieDatum {
  key: string;
  value: number;
  label: string;
  color: string;
}

export const ResultPieChart = ({ data }: { data: TPieDatum[] }) => {
  const { t } = useTranslation();
  const chartData = data
    .filter((d) => d.value > 0)
    .map((d) => ({ name: d.label, value: d.value, color: d.color }));
  if (!chartData.length) {
    return <div className="text-xs text-tertiary">{t("test.noData")}</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={180}>
      <PieChart>
        <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2}>
          {chartData.map((d) => (
            <Cell key={d.name} fill={d.color} />
          ))}
        </Pie>
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
};

export const DistributionBarChart = ({ data }: { data: Array<Record<string, any>> }) => {
  const { t } = useTranslation();
  if (!data?.length) {
    return <div className="text-xs text-tertiary">{t("test.noData")}</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data}>
        <XAxis dataKey="name" fontSize={10} />
        <YAxis fontSize={10} allowDecimals={false} />
        <Tooltip />
        <Bar dataKey="total" name={t("test.total")} fill="#1976d2" stackId="a" />
        <Bar dataKey="passed" name={t("test.pass")} fill={RESULT_COLORS.passed} stackId="a" />
        <Bar dataKey="failed" name={t("test.fail")} fill={RESULT_COLORS.failed} stackId="a" />
      </BarChart>
    </ResponsiveContainer>
  );
};

/** 将 distributions 桶（如 by_priority / by_type）转成图表数据行。 */
export const distributionToRows = (buckets: Record<string, any> | null | undefined): Array<Record<string, any>> => {
  if (!buckets) return [];
  return Object.entries(buckets).map(([name, value]) => Object.assign({ name }, value as object));
};
