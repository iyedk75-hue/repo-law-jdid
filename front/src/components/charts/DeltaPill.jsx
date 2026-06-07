// Trend badge. `value` is a fraction (0.12 = +12%). null → neutral "—" (never a fake +0.0%).
export default function DeltaPill({ value, invert = false }) {
  if (value == null || !isFinite(value)) {
    return (
      <span className="inline-flex items-center rounded-full border border-dashed border-stone-300 px-2 py-0.5 font-mono text-[10px] text-stone-400">
        —
      </span>
    );
  }
  const positive = invert ? value < 0 : value > 0;
  const cls = value === 0 ? 'text-stone-400 border-stone-300' : positive ? 'text-emerald-600 border-emerald-200' : 'text-red-600 border-red-200';
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full border border-dashed px-2 py-0.5 font-mono text-[10px] tabular-nums ${cls}`}>
      <span aria-hidden>{value >= 0 ? '▲' : '▼'}</span>
      {value >= 0 ? '+' : ''}{(value * 100).toFixed(1)}%
    </span>
  );
}
