import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import Modal from '@/components/ui/Modal';
import { SkeletonTable } from '@/components/ui/Skeleton';
import api from '@/lib/api';

/* ── Grid geometry ─────────────────────────────────────────────── */
const DAY_START = 8 * 60;   // 08:00
const DAY_END = 20 * 60;    // 20:00
const STEP = 30;            // minutes per row
const ROW_H = 34;           // px per row
const ROWS = (DAY_END - DAY_START) / STEP;
const PALETTE = ['#2563eb', '#9d4300', '#059669', '#7c3aed', '#dc2626', '#0891b2', '#c2410c', '#4f46e5'];

const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const shiftDate = (str, delta) => {
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

const inputClass = 'mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100';

export default function PlanningIndex() {
  const { t, i18n } = useTranslation();
  const { apiBasePath } = useAuth();
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';

  const [date, setDate] = useState(todayStr());
  const [view, setView] = useState('day');
  const [weekDays, setWeekDays] = useState([]);
  const [weekRange, setWeekRange] = useState(null);
  const [cars, setCars] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState(null);
  const [carsOpen, setCarsOpen] = useState(false);
  const [lesson, setLesson] = useState(null); // modal state

  const loadDay = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`${apiBasePath}/driving-sessions?date=${date}&view=${view}`);
      setCars(data.cars || []);
      setSessions(data.sessions || []);
      setWeekDays(data.days || []);
      setWeekRange(data.range || null);
    } catch {
      setCars([]); setSessions([]); setWeekDays([]); setWeekRange(null);
    } finally {
      setLoading(false);
    }
  }, [apiBasePath, date, view]);

  useEffect(() => { loadDay(); }, [loadDay]);

  const sessionsByCar = useMemo(() => {
    const map = {};
    sessions.forEach((s) => { (map[s.car_id] ||= []).push(s); });
    return map;
  }, [sessions]);

  const dateLabel = useMemo(() => {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }, [date, locale]);

  const openCreate = (carId, startMin) => {
    setLesson({ mode: 'create', carId, startMin, endMin: Math.min(startMin + 60, DAY_END), candidate: null, note: '', error: null });
  };
  const openCreateWeek = (dateStr, startMin) => {
    setLesson({ mode: 'create', carId: cars[0]?.id || '', startMin, endMin: Math.min(startMin + 60, DAY_END), candidate: null, note: '', date: dateStr, error: null });
  };
  const openEdit = (s) => {
    setLesson({
      mode: 'edit', id: s.id, carId: s.car_id, startMin: s.start_min, endMin: s.end_min,
      candidate: { id: s.user_id, name: s.user_name }, note: s.note || '', status: s.status, error: null,
    });
  };

  return (
    <AppLayout flash={flash}>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.nav.planning')}
            title={t('ui.admin_planning.index_title')}
            intro={t('ui.admin_planning.index_intro')}
            className="!px-8 !py-9 sm:!py-10"
            contentClassName="gap-5"
            textClassName="space-y-2.5"
            titleClassName="text-3xl sm:text-4xl"
            introClassName="max-w-2xl text-[0.92rem]"
            sideContent={(
              <button onClick={() => setCarsOpen(true)} className="btn-admin-entry">
                {t('ui.admin_planning.manage_cars')}
              </button>
            )}
          />

          {/* Date navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5">
            <h3 className="text-base font-bold capitalize text-slate-800 sm:text-lg">
              {view === 'week' && weekRange ? `${weekRange.start} → ${weekRange.end}` : dateLabel}
            </h3>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-full border border-slate-200 p-1">
                <button type="button" onClick={() => setView('day')}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${view === 'day' ? 'bg-slate-800 text-white' : 'text-slate-600'}`}>
                  {t('ui.admin_planning.view_day')}
                </button>
                <button type="button" onClick={() => setView('week')}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${view === 'week' ? 'bg-slate-800 text-white' : 'text-slate-600'}`}>
                  {t('ui.admin_planning.view_week')}
                </button>
              </div>
              <button onClick={() => setDate((d) => shiftDate(d, view === 'week' ? -7 : -1))} className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M15 18l-6-6 6-6" /></svg>
              </button>
              <button onClick={() => setDate(todayStr())} className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">{t('ui.admin_planning.today')}</button>
              <button onClick={() => setDate((d) => shiftDate(d, view === 'week' ? 7 : 1))} className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M9 18l6-6-6-6" /></svg>
              </button>
            </div>
          </div>

          {loading ? <SkeletonTable rows={6} cols={4} /> : cars.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-14 text-center shadow-sm">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className="h-12 w-12 text-slate-300"><path d="M5 13l1.6-4.8A2 2 0 0 1 8.5 7h7a2 2 0 0 1 1.9 1.2L19 13" /><path d="M4 13h16v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /></svg>
              <p className="text-base font-bold text-slate-700">{t('ui.admin_planning.no_cars_title')}</p>
              <p className="text-sm text-slate-400">{t('ui.admin_planning.no_cars_hint')}</p>
              <button onClick={() => setCarsOpen(true)} className="btn-admin-entry mt-1">{t('ui.admin_planning.add_car')}</button>
            </div>
          ) : view === 'week' ? (
            <WeekGrid days={weekDays} cars={cars} sessions={sessions} onSlot={openCreateWeek} onBar={openEdit} locale={locale} />
          ) : (
            <DayGrid cars={cars} sessionsByCar={sessionsByCar} onSlot={openCreate} onBar={openEdit} />
          )}
        </div>
      </div>

      {carsOpen && (
        <CarsModal
          apiBasePath={apiBasePath}
          onClose={() => setCarsOpen(false)}
          onChanged={() => { loadDay(); setFlash({ status: t('ui.admin_planning.car_saved') }); }}
        />
      )}

      {lesson && (
        <LessonModal
          apiBasePath={apiBasePath}
          cars={cars}
          date={date}
          state={lesson}
          setState={setLesson}
          onClose={() => setLesson(null)}
          onSaved={(msg) => { setLesson(null); loadDay(); setFlash({ status: msg }); }}
        />
      )}
    </AppLayout>
  );
}

/* ── Day grid (cars as columns) ────────────────────────────────── */
const HEADER_H = 52; // px, car header height (kept in sync with the time-rail spacer)

function useIsMobile(query = '(max-width: 640px)') {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const handler = (e) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    setIsMobile(mq.matches);
    return () => mq.removeEventListener('change', handler);
  }, [query]);
  return isMobile;
}

/* ── Week grid (days as columns, sessions colored by car) ──────────── */
function WeekGrid({ days, cars, sessions, onSlot, onBar, locale }) {
  const rows = Array.from({ length: ROWS });
  const carById = Object.fromEntries(cars.map((c) => [c.id, c]));
  const byDay = {};
  for (const d of days) byDay[d] = [];
  for (const s of sessions) (byDay[s.date] ||= []).push(s);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {cars.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />{c.name}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex min-w-full">
          <div className="w-14 shrink-0 border-e border-slate-100 bg-slate-50/40">
            <div style={{ height: HEADER_H }} className="border-b border-slate-100" />
            {rows.map((_, i) => {
              const m = DAY_START + i * STEP;
              return (
                <div key={i} className="border-t border-slate-100" style={{ height: ROW_H }}>
                  {m % 60 === 0 && <span className="block px-1 pt-0.5 text-end text-[10px] font-semibold text-slate-400">{fmt(m)}</span>}
                </div>
              );
            })}
          </div>
          <div className="flex min-w-0 flex-1">
            {days.map((d) => {
              const [y, mo, dy] = d.split('-').map(Number);
              const label = new Date(y, mo - 1, dy).toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
              return (
                <div key={d} className="flex min-w-[120px] flex-1 flex-col border-s border-slate-100">
                  <div style={{ height: HEADER_H }} className="border-b border-slate-100 px-2 py-2">
                    <p className="truncate text-xs font-bold capitalize text-slate-700">{label}</p>
                  </div>
                  <div className="relative" style={{ height: ROWS * ROW_H }}>
                    {rows.map((_, i) => (
                      <div key={i} onClick={() => onSlot(d, DAY_START + i * STEP)}
                        className="cursor-pointer border-t border-slate-100 transition hover:bg-blue-50/60" style={{ height: ROW_H }} />
                    ))}
                    {(byDay[d] || []).map((s) => {
                      const top = ((s.start_min - DAY_START) / STEP) * ROW_H;
                      const height = ((s.end_min - s.start_min) / STEP) * ROW_H;
                      const car = carById[s.car_id];
                      const cancelled = s.status === 'cancelled';
                      return (
                        <button key={s.id} onClick={(e) => { e.stopPropagation(); onBar(s); }}
                          className="absolute inset-x-1 overflow-hidden rounded-lg px-1.5 py-1 text-start text-[11px] text-white shadow-md transition hover:brightness-110"
                          style={{ top: top + 2, height: Math.max(height - 4, 22), backgroundColor: cancelled ? '#94a3b8' : (car?.color || '#475569'), opacity: cancelled ? 0.7 : 1 }}>
                          <p className="truncate font-bold leading-tight">{s.user_name}</p>
                          <p className="truncate leading-tight opacity-90">{fmt(s.start_min)}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function DayGrid({ cars, sessionsByCar, onSlot, onBar }) {
  const isMobile = useIsMobile();
  const rowH = isMobile ? 46 : ROW_H; // bigger tap targets on phones
  const [activeCar, setActiveCar] = useState(0);
  const safeActive = Math.min(activeCar, Math.max(0, cars.length - 1));
  const rows = Array.from({ length: ROWS });
  // On phones, show one car at a time (swap via the selector) instead of
  // forcing a wide horizontal scroll across every car.
  const visibleCars = isMobile ? cars.slice(safeActive, safeActive + 1) : cars;

  return (
    <div className="space-y-3">
      {isMobile && cars.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {cars.map((car, i) => (
            <button
              key={car.id}
              onClick={() => setActiveCar(i)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${i === safeActive ? 'border-transparent text-white shadow' : 'border-slate-200 bg-white text-slate-600'}`}
              style={i === safeActive ? { backgroundColor: car.color } : undefined}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: i === safeActive ? '#fff' : car.color }} />
              {car.name}
            </button>
          ))}
        </div>
      )}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex min-w-full">
          {/* Time rail */}
          <div className="w-14 shrink-0 border-e border-slate-100 bg-slate-50/40">
            <div style={{ height: HEADER_H }} className="border-b border-slate-100" />
            {rows.map((_, i) => {
              const m = DAY_START + i * STEP;
              return (
                <div key={i} className="border-t border-slate-100" style={{ height: rowH }}>
                  {m % 60 === 0 && <span className="block px-1 pt-0.5 text-end text-[10px] font-semibold text-slate-400">{fmt(m)}</span>}
                </div>
              );
            })}
          </div>

          {/* Car columns — grow to fill the width, scroll only when many */}
          <div className="flex min-w-0 flex-1">
            {visibleCars.map((car) => (
              <div key={car.id} className="flex min-w-[150px] flex-1 flex-col border-s border-slate-100">
                <div style={{ height: HEADER_H, borderTop: `3px solid ${car.color}` }} className="border-b border-slate-100 px-3 py-2">
                  <p className="truncate text-sm font-bold text-slate-800">{car.name}</p>
                  {car.plate && <p className="truncate text-xs text-slate-400">{car.plate}</p>}
                </div>
                <div className="relative" style={{ height: ROWS * rowH }}>
                  {rows.map((_, i) => (
                    <div
                      key={i}
                      onClick={() => onSlot(car.id, DAY_START + i * STEP)}
                      className="cursor-pointer border-t border-slate-100 transition hover:bg-blue-50/60"
                      style={{ height: rowH }}
                    />
                  ))}
                  {(sessionsByCar[car.id] || []).map((s) => {
                    const top = ((s.start_min - DAY_START) / STEP) * rowH;
                    const height = ((s.end_min - s.start_min) / STEP) * rowH;
                    const cancelled = s.status === 'cancelled';
                    return (
                      <button
                        key={s.id}
                        onClick={(e) => { e.stopPropagation(); onBar(s); }}
                        className="absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-start text-xs text-white shadow-md transition hover:brightness-110"
                        style={{ top: top + 2, height: Math.max(height - 4, 28), backgroundColor: cancelled ? '#94a3b8' : car.color, opacity: cancelled ? 0.7 : 1 }}
                      >
                        <p className="truncate font-bold leading-tight">{s.user_name}</p>
                        <p className="truncate leading-tight opacity-90">{fmt(s.start_min)}–{fmt(s.end_min)}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Lesson modal ──────────────────────────────────────────────── */
function LessonModal({ apiBasePath, cars, date, state, setState, onClose, onSaved }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef(null);

  const startOpts = []; for (let m = DAY_START; m < DAY_END; m += STEP) startOpts.push(m);
  const endOpts = []; for (let m = DAY_START + STEP; m <= DAY_END; m += STEP) endOpts.push(m);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) { setResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await api.get(`${apiBasePath}/candidates?q=${encodeURIComponent(query.trim())}&account_type=conduite&per_page=15`);
        setResults(data.candidates?.data || []);
      } catch { setResults([]); } finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, apiBasePath]);

  const set = (patch) => setState((s) => ({ ...s, ...patch }));

  return (
    <Modal show onClose={onClose} maxWidth="lg">
      <LessonForm
        apiBasePath={apiBasePath}
        cars={cars}
        date={date}
        state={state}
        set={set}
        startOpts={startOpts}
        endOpts={endOpts}
        query={query}
        setQuery={setQuery}
        results={results}
        searching={searching}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Modal>
  );
}

function LessonForm({ apiBasePath, cars, date, state, set, startOpts, endOpts, query, setQuery, results, searching, onClose, onSaved }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!state.candidate) { set({ error: t('ui.admin_planning.no_candidate') }); return; }
    if (state.endMin <= state.startMin) { set({ error: t('ui.admin_planning.end') }); return; }
    setSaving(true); set({ error: null });
    try {
      const payload = {
        car_id: state.carId, user_id: state.candidate.id, date: state.date || date,
        start_min: state.startMin, end_min: state.endMin, note: state.note || null,
      };
      if (state.mode === 'create') {
        await api.post(`${apiBasePath}/driving-sessions`, payload);
        onSaved(t('ui.admin_planning.saved'));
      } else {
        await api.patch(`${apiBasePath}/driving-sessions/${state.id}`, {
          car_id: state.carId, start_min: state.startMin, end_min: state.endMin,
          note: state.note || null, status: state.status,
        });
        onSaved(t('ui.admin_planning.saved'));
      }
    } catch (err) {
      const msg = err?.errors?.time?.[0] || err?.message || t('ui.admin_planning.overlap');
      set({ error: err?.status === 409 ? t('ui.admin_planning.overlap') : msg });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t('ui.admin_planning.delete_confirm'))) return;
    setSaving(true);
    try {
      await api.delete(`${apiBasePath}/driving-sessions/${state.id}`);
      onSaved(t('ui.admin_planning.lesson_deleted'));
    } catch (err) { set({ error: err?.message }); } finally { setSaving(false); }
  };

  return (
    <div className="p-6">
      <h3 className="mb-4 text-lg font-bold text-slate-900">
        {state.mode === 'create' ? t('ui.admin_planning.add_lesson') : t('ui.admin_planning.edit_lesson')}
      </h3>

      {/* Candidate */}
      <div className="mb-3">
        <label className="block text-sm font-medium text-slate-600">{t('ui.admin_planning.candidate')}</label>
        {state.candidate ? (
          <div className="mt-1 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3 py-2">
            <span className="text-sm font-semibold text-blue-800">{state.candidate.name}</span>
            <button onClick={() => { set({ candidate: null }); setQuery(''); }} className="text-xs font-semibold text-blue-600 hover:underline">✕</button>
          </div>
        ) : (
          <>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('ui.admin_planning.candidate_search')} className={inputClass} autoFocus />
            <p className="mt-1 text-xs text-slate-400">{t('ui.admin_planning.only_conduite_hint')}</p>
            {(searching || results.length > 0 || query.trim()) && (
              <div className="mt-1 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-sm">
                {searching && <p className="px-3 py-2 text-xs text-slate-400">…</p>}
                {results.map((c) => (
                  <button key={c.id} onClick={() => { set({ candidate: { id: c.id, name: c.name } }); setQuery(''); }} className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                    <span className="font-medium">{c.name}</span>
                    <span className="ml-2 text-xs text-slate-400">{c.email || c.phone}</span>
                  </button>
                ))}
                {!searching && query.trim() && results.length === 0 && (
                  <p className="px-3 py-2 text-xs text-slate-400">{t('ui.admin_planning.no_conduite_results')}</p>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Car + time */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-sm font-medium text-slate-600">{t('ui.admin_planning.car')}</label>
          <select value={state.carId} onChange={(e) => set({ carId: e.target.value })} className={inputClass}>
            {cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-600">{t('ui.admin_planning.start')}</label>
          <select value={state.startMin} onChange={(e) => { const v = Number(e.target.value); set({ startMin: v, endMin: Math.max(state.endMin, v + STEP) }); }} className={inputClass}>
            {startOpts.map((m) => <option key={m} value={m}>{fmt(m)}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-600">{t('ui.admin_planning.end')}</label>
          <select value={state.endMin} onChange={(e) => set({ endMin: Number(e.target.value) })} className={inputClass}>
            {endOpts.filter((m) => m > state.startMin).map((m) => <option key={m} value={m}>{fmt(m)}</option>)}
          </select>
        </div>
      </div>

      {/* Status (edit only) */}
      {state.mode === 'edit' && (
        <div className="mt-3">
          <label className="block text-sm font-medium text-slate-600">{t('ui.admin_planning.status')}</label>
          <select value={state.status} onChange={(e) => set({ status: e.target.value })} className={inputClass}>
            <option value="scheduled">{t('ui.admin_planning.status_scheduled')}</option>
            <option value="done">{t('ui.admin_planning.status_done')}</option>
            <option value="cancelled">{t('ui.admin_planning.status_cancelled')}</option>
          </select>
        </div>
      )}

      {/* Note */}
      <div className="mt-3">
        <label className="block text-sm font-medium text-slate-600">{t('ui.admin_planning.note')}</label>
        <textarea value={state.note} onChange={(e) => set({ note: e.target.value })} rows={2} className={inputClass} />
      </div>

      {state.error && <p className="mt-3 text-sm font-medium text-red-600">{state.error}</p>}

      <div className="mt-5 flex items-center justify-between gap-2">
        {state.mode === 'edit'
          ? <button onClick={remove} disabled={saving} className="btn-danger">{t('ui.admin_planning.delete')}</button>
          : <span />}
        <div className="flex gap-2">
          <button onClick={onClose} className="btn-neutral">{t('ui.notifications.close')}</button>
          <button onClick={submit} disabled={saving} className="btn-admin-entry">{t('ui.admin_planning.save')}</button>
        </div>
      </div>
    </div>
  );
}

/* ── Cars management modal ─────────────────────────────────────── */
function CarsModal({ apiBasePath, onClose, onChanged }) {
  const { t } = useTranslation();
  const [cars, setCars] = useState([]);
  const [form, setForm] = useState({ id: null, name: '', plate: '', color: PALETTE[0] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try { const data = await api.get(`${apiBasePath}/cars`); setCars(data.cars || []); } catch { setCars([]); }
  }, [apiBasePath]);
  useEffect(() => { load(); }, [load]);

  const reset = () => setForm({ id: null, name: '', plate: '', color: PALETTE[0] });

  const submit = async () => {
    if (!form.name.trim()) { setError(t('ui.admin_planning.car_name')); return; }
    setSaving(true); setError(null);
    try {
      if (form.id) await api.patch(`${apiBasePath}/cars/${form.id}`, { name: form.name, plate: form.plate, color: form.color });
      else await api.post(`${apiBasePath}/cars`, { name: form.name, plate: form.plate, color: form.color });
      reset(); await load(); onChanged();
    } catch (err) { setError(err?.message); } finally { setSaving(false); }
  };

  const retire = async (id) => {
    if (!window.confirm(t('ui.admin_planning.car_retire_confirm'))) return;
    try { await api.delete(`${apiBasePath}/cars/${id}`); await load(); onChanged(); }
    catch (err) { setError(err?.errors?.car?.[0] || err?.message); }
  };

  return (
    <Modal show onClose={onClose} maxWidth="lg">
      <div className="p-6">
        <h3 className="mb-4 text-lg font-bold text-slate-900">{t('ui.admin_planning.cars_title')}</h3>

        {/* Existing cars */}
        <div className="mb-4 space-y-2">
          {cars.filter((c) => c.is_active).map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2">
              <span className="h-5 w-5 shrink-0 rounded" style={{ backgroundColor: c.color }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{c.name}</p>
                {c.plate && <p className="truncate text-xs text-slate-400">{c.plate}</p>}
              </div>
              <button onClick={() => setForm({ id: c.id, name: c.name, plate: c.plate || '', color: c.color })} className="text-xs font-semibold text-blue-600 hover:underline">{t('ui.common.edit', 'Modifier')}</button>
              <button onClick={() => retire(c.id)} className="text-xs font-semibold text-red-500 hover:underline">{t('ui.admin_planning.car_retire')}</button>
            </div>
          ))}
        </div>

        {/* Add / edit form */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">{t('ui.admin_planning.car_name')}</label>
              <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">{t('ui.admin_planning.car_plate')}</label>
              <input value={form.plate} onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value }))} className={inputClass} />
            </div>
          </div>
          <div className="mt-3">
            <label className="block text-xs font-medium text-slate-600">{t('ui.admin_planning.car_color')}</label>
            <div className="mt-1 flex flex-wrap gap-2">
              {PALETTE.map((col) => (
                <button key={col} onClick={() => setForm((f) => ({ ...f, color: col }))}
                  className={`h-7 w-7 rounded-full ring-2 ring-offset-1 transition ${form.color === col ? 'ring-slate-700' : 'ring-transparent'}`}
                  style={{ backgroundColor: col }} aria-label={col} />
              ))}
            </div>
          </div>
          {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
          <div className="mt-3 flex justify-end gap-2">
            {form.id && <button onClick={reset} className="btn-neutral">{t('ui.notifications.close')}</button>}
            <button onClick={submit} disabled={saving} className="btn-admin-entry">{form.id ? t('ui.admin_planning.save') : t('ui.admin_planning.add_car')}</button>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button onClick={onClose} className="btn-neutral">{t('ui.notifications.close')}</button>
        </div>
      </div>
    </Modal>
  );
}
