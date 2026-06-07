import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART } from './palette';

const tooltipStyle = { borderRadius: 10, border: '1px solid #e7e5e4', fontSize: 12, fontFamily: 'monospace', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' };

/** data: rows keyed by `xKey`; series: [{ key, label, color, dashed, width }]. */
export default function MultiLine({ data = [], series = [], xKey = 'period', height = 300 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="2 4" stroke={CHART.grid} />
        <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11, fill: CHART.muted }} />
        <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} tick={{ fontSize: 11, fill: CHART.muted }} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: CHART.muted, strokeDasharray: '2 4' }} />
        {series.map((s) => (
          <Line
            key={s.key}
            dataKey={s.key}
            name={s.label}
            type="monotone"
            stroke={s.color}
            strokeWidth={s.width || 1.8}
            strokeDasharray={s.dashed ? '4 4' : undefined}
            dot={false}
          />
        ))}
        <Legend verticalAlign="bottom" height={28} iconType="plainline" wrapperStyle={{ fontSize: 11 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
