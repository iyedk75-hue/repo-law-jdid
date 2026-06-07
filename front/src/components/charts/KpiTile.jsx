import Sparkline from './Sparkline';
import DeltaPill from './DeltaPill';
import { CHART } from './palette';

export default function KpiTile({ num, label, value, delta = null, invertDelta, spark = [], color = CHART.c1, caption }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-mono text-[10px] uppercase tracking-[0.22em] text-stone-500 tabular-nums">
          {num ? `№ ${String(num).padStart(2, '0')} · ` : ''}{label}
        </span>
        <DeltaPill value={delta} invert={invertDelta} />
      </div>
      <span className="font-mono text-[34px] font-semibold leading-none tracking-tight text-stone-900 tabular-nums">
        {value}
      </span>
      {caption && <span className="-mt-1 text-[11px] text-stone-500">{caption}</span>}
      <div className="-mx-1">
        <Sparkline data={spark} color={color} />
      </div>
    </div>
  );
}
