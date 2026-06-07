export default function SectionMark({ number, label, hint }) {
  return (
    <div className="mb-4 mt-10 flex items-baseline justify-between gap-6">
      <div className="flex min-w-0 items-baseline gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-stone-400 tabular-nums">
          § {String(number).padStart(2, '0')}
        </span>
        <span className="truncate font-mono text-[10px] uppercase tracking-[0.26em] text-stone-700">{label}</span>
      </div>
      {hint && <span className="hidden text-sm italic text-stone-400 md:inline">{hint}</span>}
    </div>
  );
}
