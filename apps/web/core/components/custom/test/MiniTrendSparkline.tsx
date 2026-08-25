/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// recharts 迷你趋势折线（报告列表内联，高 24px，无坐标轴）。
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

export interface TMiniTrendPoint {
  pass_rate: number;
}

interface MiniTrendSparklineProps {
  points: TMiniTrendPoint[];
  width?: number;
  height?: number;
}

export const MiniTrendSparkline = ({ points, height = 24 }: MiniTrendSparklineProps) => {
  if (!points || points.length === 0) {
    return <span className="text-xs text-tertiary">—</span>;
  }
  const data = points.map((p, i) => ({ i, pass_rate: p.pass_rate ?? 0 }));
  return (
    <div style={{ width: 64, height }} className="inline-block align-middle">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <YAxis domain={[0, 100]} hide />
          <Line
            type="monotone"
            dataKey="pass_rate"
            stroke="#1976d2"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
