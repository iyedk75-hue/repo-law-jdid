import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART, valueRampColor } from './palette';

const tooltipStyle = { borderRadius: 10, border: '1px solid #e7e5e4', fontSize: 12, fontFamily: 'monospace', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' };

/** data: [{ label, value (0–1), meta? }] — horizontal bars, value-ramped. */
export default function HBars({ data = [], height = 300, labelWidth = 150 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 6, right: 36, left: 6, bottom: 0 }}>
        <CartesianGrid horizontal={false} strokeDasharray="2 4" stroke={CHART.grid} />
        <XAxis type="number" domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: CHART.muted }} />
        <YAxis dataKey="label" type="category" tickLine={false} axisLine={false} width={labelWidth} tick={{ fontSize: 11 }} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f5f5f4', opacity: 0.5 }} formatter={(v) => [`${(v * 100).toFixed(1)}%`, 'avg']} />
        <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={14}>
          {data.map((d, i) => <Cell key={i} fill={valueRampColor(d.value)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
