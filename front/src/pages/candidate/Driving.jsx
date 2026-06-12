import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '@/layouts/AppLayout';
import Loader from '@/components/ui/Loader';
import api from '@/lib/api';

const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const STATUS_PILL = {
  scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  done: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-600 border-rose-200',
};

const parseDay = (str) => {
  const [y, m, d] = (str || '').split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

/** Monday-based start of week for grouping. */
const weekStart = (d) => {
  const out = new Date(d);
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7));
  out.setHours(0, 0, 0, 0);
  return out;
};

function StatusPill({ status, t }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
      {t(`ui.driving.status_${status}`)}
    </span>
  );
}

function SessionCard({ s, locale, t }) {
  const day = parseDay(s.date);
  const durationMin = s.end_min - s.start_min;
  const h = Math.floor(durationMin / 60);
  const m = durationMin % 60;
  const duration = h && m ? `${h}h${String(m).padStart(2, '0')}` : h ? t('ui.driving.hours', { count: h }) : t('ui.driving.minutes', { count: m });

  return (
    <article className={`cand-lift flex flex-wrap items-center gap-4 rounded-[1.5rem] border bg-white p-5 shadow-sm transition ${s.status === 'cancelled' ? 'border-rose-100 opacity-75' : 'border-[#f0e9dd]'}`}>
      <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#fff7ed] text-[#9a3412]">
        <span className="text-lg font-extrabold leading-none">{day?.getDate()}</span>
        <span className="mt-0.5 text-[10px] font-bold uppercase">{day?.toLocaleDateString(locale, { month: 'short' })}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-extrabold text-[#1c1917]">{day?.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <p className="mt-0.5 text-sm font-semibold text-[#78716c]" dir="ltr">
          {fmt(s.start_min)} → {fmt(s.end_min)} <span className="text-xs font-medium">({duration})</span>
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#a8a29e]">
          {s.car_name && (
            <span className="inline-flex items-center gap-1">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l1.6-4.8A2 2 0 0 1 8.5 7h7a2 2 0 0 1 1.9 1.2L19 13" /><path d="M4 13h16v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /></svg>
              {t('ui.driving.car')}: {s.car_name}
            </span>
          )}
          {s.note && <span className="truncate">{t('ui.driving.note')}: {s.note}</span>}
        </p>
      </div>
      <StatusPill status={s.status} t={t} />
    </article>
  );
}

export default function Driving() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPast, setShowPast] = useState(false);

  useEffect(() => {
    api.get('/candidate/driving-sessions')
      .then(setData)
      .catch(() => setData({ sessions: [] }))
      .finally(() => setLoading(false));
  }, []);

  const { next, groups, past } = useMemo(() => {
    const sessions = data?.sessions || [];
    const todayStr = data?.today || new Date().toISOString().slice(0, 10);
    const upcoming = sessions.filter((s) => s.status === 'scheduled' && s.date >= todayStr);
    const pastList = sessions
      .filter((s) => !(s.status === 'scheduled' && s.date >= todayStr))
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    // Group upcoming by week relative to today.
    const thisWeek = weekStart(parseDay(todayStr) || new Date()).getTime();
    const WEEK = 7 * 24 * 3600 * 1000;
    const byWeek = new Map();
    upcoming.forEach((s) => {
      const idx = Math.floor((weekStart(parseDay(s.date)).getTime() - thisWeek) / WEEK);
      const key = idx <= 0 ? 'this_week' : idx === 1 ? 'next_week' : 'later';
      if (!byWeek.has(key)) byWeek.set(key, []);
      byWeek.get(key).push(s);
    });

    return { next: upcoming[0] || null, groups: byWeek, past: pastList };
  }, [data]);

  const todayStr = data?.today || '';
  const nextDay = next ? parseDay(next.date) : null;
  const daysUntil = next && todayStr
    ? Math.round((parseDay(next.date) - parseDay(todayStr)) / 86400000)
    : null;
  const countdown = daysUntil === 0 ? t('ui.driving.today') : daysUntil === 1 ? t('ui.driving.tomorrow') : t('ui.driving.in_days', { count: daysUntil });

  const header = (
    <div className="cand-hero-bg candidate-page-hero cand-enter cand-d1 rounded-[2rem] px-8 py-10 text-center">
      <p className="cand-overline">{t('ui.nav.driving')}</p>
      <h2 className="cand-display mt-2 text-3xl sm:text-4xl">{t('ui.driving.title')}</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#78716c]">{t('ui.driving.intro')}</p>
    </div>
  );

  if (loading) {
    return (
      <AppLayout header={header} headerClassName="page-header-plain">
        <Loader variant="inline" showOrbit={false} />
      </AppLayout>
    );
  }

  const hasAny = (data?.sessions || []).length > 0;

  return (
    <AppLayout header={header} headerClassName="page-header-plain">
      <div className="py-8">
        <div className="mx-auto max-w-4xl space-y-8 px-4 sm:px-6 lg:px-8">

          {/* ── Next session hero ── */}
          {next ? (
            <section className="cand-enter cand-d2 relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#1c1917] via-[#292017] to-[#3b2a14] p-7 text-white shadow-[0_24px_50px_rgba(28,25,23,0.35)] sm:p-9">
              <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-orange-500/15" />
              <div className="absolute -bottom-14 -right-6 h-44 w-44 rounded-full bg-amber-400/10" />
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-400">{t('ui.driving.next_session')}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-5">
                <div>
                  <h3 className="text-2xl font-extrabold sm:text-3xl">
                    {nextDay?.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}
                  </h3>
                  <p className="mt-2 text-lg font-bold text-amber-300" dir="ltr">{fmt(next.start_min)} → {fmt(next.end_min)}</p>
                  {next.car_name && <p className="mt-1 text-sm text-white/70">🚗 {t('ui.driving.car')}: {next.car_name}</p>}
                  {next.note && <p className="mt-1 text-sm text-white/60">{next.note}</p>}
                </div>
                <div className="rounded-2xl bg-white/10 px-6 py-4 text-center backdrop-blur">
                  <p className="text-2xl font-extrabold text-amber-300">{countdown}</p>
                  <p className="mt-1 text-xs text-white/60">{t('ui.driving.be_ready')}</p>
                </div>
              </div>
            </section>
          ) : (
            <section className="cand-enter cand-d2 rounded-[2rem] border border-dashed border-[#e7dccB] bg-white/70 p-10 text-center">
              <svg className="mx-auto h-12 w-12 text-[#d6cdc2]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
              <p className="mt-4 text-sm font-semibold text-[#78716c]">{hasAny ? t('ui.driving.no_upcoming') : t('ui.driving.empty')}</p>
              <p className="mt-1 text-xs text-[#a8a29e]">{t('ui.driving.contact_school')}</p>
            </section>
          )}

          {/* ── Upcoming, grouped by week ── */}
          {['this_week', 'next_week', 'later'].map((key, gi) => {
            const list = groups.get(key);
            if (!list?.length) return null;
            return (
              <section key={key} className={`cand-enter cand-d${3 + gi} space-y-3`}>
                <h4 className="cand-overline">{t(`ui.driving.${key}`)}</h4>
                {list.map((s) => <SessionCard key={s.id} s={s} locale={locale} t={t} />)}
              </section>
            );
          })}

          {/* ── Past sessions (collapsible) ── */}
          {past.length > 0 && (
            <section className="cand-enter cand-d6">
              <button
                type="button"
                onClick={() => setShowPast((v) => !v)}
                className="flex w-full items-center justify-between rounded-2xl border border-[#f0e9dd] bg-white px-5 py-4 text-start font-bold text-[#57534e] transition hover:border-amber-200"
              >
                <span>{t('ui.driving.past_sessions')} ({past.length})</span>
                <svg className={`h-5 w-5 transition-transform ${showPast ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
              </button>
              {showPast && (
                <div className="mt-3 space-y-3">
                  {past.map((s) => <SessionCard key={s.id} s={s} locale={locale} t={t} />)}
                </div>
              )}
            </section>
          )}

        </div>
      </div>
    </AppLayout>
  );
}
