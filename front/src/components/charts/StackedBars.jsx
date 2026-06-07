import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART } from './palette';

const tooltipStyle = { borderRadius: 10, border: '1px solid #e7e5e4', fontSize: 12, fontFamily: 'monospace', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' };

/** data: [{ bucket, passed, failed }] — stacked pass/fail per readiness band. */
export default function StackedBars({ data = [], height = 280, passedLabel = 'passed', failedLabel = 'failed' }) {
  const rows = data.map((d) => ({ bucket: d.bucket, [passedLabel]: d.passed, [failedLabel]: d.failed }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="2 4" stroke={CHART.grid} />
        <XAxis dataKey="bucket" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11, fill: CHART.muted }} />
        <YAxis hide allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f5f5f4', opacity: 0.5 }} />
        <Bar dataKey={failedLabel} stackId="a" fill={CHART.danger} barSize={30} />
        <Bar dataKey={passedLabel} stackId="a" fill={CHART.success} radius={[4, 4, 0, 0]} barSize={30} />
      </BarChart>
    </ResponsiveContainer>
  );
}
