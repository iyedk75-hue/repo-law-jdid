import { Cell, Label, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const tooltipStyle = {
  borderRadius: 10,
  border: '1px solid var(--chart-tooltip-border)',
  background: 'var(--chart-tooltip-bg)',
  color: 'var(--chart-tooltip-ink)',
  fontSize: 12,
  fontFamily: 'var(--font-mono, monospace)',
  boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
};

/** data: [{ key, label, value, color }] */
export default function Donut({ data = [], totalLabel = 'total', height = 220 }) {
  const total = data.reduce((s, d) => s + (d.value || 0), 0);
  return (
    <div className="flex flex-col items-center gap-4">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Tooltip contentStyle={tooltipStyle} />
          <Pie data={data} dataKey="value" nameKey="label" innerRadius={62} outerRadius={92} paddingAngle={2} strokeWidth={2} stroke="var(--chart-card-bg)">
            {data.map((d) => (
              <Cell key={d.key} fill={d.color} />
            ))}
            <Label
              content={({ viewBox }) => {
                if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                  const cx = viewBox.cx ?? 0;
                  const cy = viewBox.cy ?? 0;
                  return (
                    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                      <tspan x={cx} y={cy - 4} style={{ fontSize: 22, fontWeight: 600, fontFamily: 'monospace', fill: 'var(--chart-center-ink)' }}>
                        {total.toLocaleString()}
                      </tspan>
                      <tspan x={cx} y={cy + 15} style={{ fontSize: 9, letterSpacing: '0.18em', fill: 'var(--chart-center-sub)' }} className="uppercase">
                        {totalLabel}
                      </tspan>
                    </text>
                  );
                }
                return null;
              }}
            />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="flex w-full flex-col gap-1.5">
        {data.map((d) => (
          <div key={d.key} className="grid grid-cols-[12px_1fr_auto] items-center gap-2.5">
            <span className="block size-2.5 rounded-sm" style={{ background: d.color }} />
            <span className="text-xs font-medium text-stone-700">{d.label}</span>
            <span className="font-mono text-xs tabular-nums text-stone-600">{d.value.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
