import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_VAR } from './palette';

const tooltipStyle = {
  borderRadius: 10,
  border: '1px solid var(--chart-tooltip-border)',
  background: 'var(--chart-tooltip-bg)',
  color: 'var(--chart-tooltip-ink)',
  fontSize: 12,
  fontFamily: 'var(--font-mono, monospace)',
  boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
};

export default function MiniArea({ data = [], labels = [], color = CHART_VAR.c1, height = 220, valueLabel = 'Value' }) {
  const rawId = useId().replace(/:/g, '');
  const series = data.map((v, i) => ({ label: labels[i] ?? `${i + 1}`, [valueLabel]: v }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={series} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`area-${rawId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.5} />
            <stop offset="95%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="2 4" stroke={CHART_VAR.grid} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11, fill: CHART_VAR.axis }} />
        <YAxis hide allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: CHART_VAR.axis, strokeDasharray: '2 4' }} />
        <Area dataKey={valueLabel} type="natural" stroke={color} strokeWidth={1.8} fill={`url(#area-${rawId})`} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
