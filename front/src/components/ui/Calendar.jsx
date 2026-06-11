import { useState } from 'react';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad = (n) => String(n).padStart(2, '0');
const toStr = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

/**
 * Clean month-grid date picker (shadcn-style look).
 * Props: value ("YYYY-MM-DD" | ''), onChange(dateStr), locale.
 */
export default function Calendar({ value, onChange, locale = 'fr-FR' }) {
  const sel = value ? new Date(`${value}T00:00:00`) : null;
  const [view, setView] = useState(sel || new Date());
  const year = view.getFullYear();
  const month = view.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const now = new Date();
  const todayStr = toStr(now.getFullYear(), now.getMonth(), now.getDate());

  const cells = [];
  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  const monthLabel = view.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const go = (delta) => setView(new Date(year, month + delta, 1));

  return (
    <div className="w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => go(-1)} aria-label="Previous month"
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100">
          <svg className="h-4 w-4 rtl:-scale-x-100" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <span className="text-sm font-semibold capitalize text-slate-800">{monthLabel}</span>
        <button type="button" onClick={() => go(1)} aria-label="Next month"
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100">
          <svg className="h-4 w-4 rtl:-scale-x-100" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1 text-[11px] font-medium text-slate-400">{w}</div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const ds = toStr(year, month, d);
          const isSel = ds === value;
          const isToday = ds === todayStr;
          return (
            <button
              key={ds}
              type="button"
              onClick={() => onChange(ds)}
              className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition ${
                isSel
                  ? 'bg-slate-900 font-semibold text-white'
                  : isToday
                    ? 'border border-slate-300 text-slate-800'
                    : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}
