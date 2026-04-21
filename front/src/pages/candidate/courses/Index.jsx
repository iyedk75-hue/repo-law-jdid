import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/contexts/LocaleContext';
import AppLayout from '@/layouts/AppLayout';
import { SkeletonCourseGrid } from '@/components/ui/Skeleton';
import api from '@/lib/api';

export default function CoursesIndex() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [courses, setCourses] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [categoryLabels, setCategoryLabels] = useState({});
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/candidate/courses?page=${page}`).then((data) => {
      setCourses(data.courses?.data ?? data.courses ?? []);
      setLastPage(data.courses?.last_page ?? 1);
      setCategoryLabels(data.categoryLabels ?? {});
    }).catch((err) => { if (err.status === 403) setBlocked(true); }).finally(() => setLoading(false));
  }, [page]);

  const header = (
    <div className="cand-hero-bg candidate-page-hero cand-enter cand-d1 rounded-[2rem] px-8 py-10 text-center">
      <p className="cand-overline">{t('ui.classroom.kicker')}</p>
      <h2 className="cand-display mt-2">{t('ui.classroom.title')}</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed" style={{ color: '#78716c' }}>
        {t('ui.classroom.subtitle')}
      </p>
    </div>
  );

  if (blocked) {
    return (
      <AppLayout header={header} headerClassName="page-header-plain">
        <div className="py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="cand-card cand-enter cand-d1" style={{ borderColor: '#d97706', borderWidth: '2px' }}>
              <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'linear-gradient(135deg, #fef3c7, #fde68a)' }}>
                      <svg className="h-5 w-5" style={{ color: '#92400e' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 9v4" /><path d="M12 17h.01" />
                        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      </svg>
                    </span>
                    <h3 className="text-2xl font-extrabold tracking-tight" style={{ color: '#1c1917' }}>{t('ui.common.access_blocked')}</h3>
                  </div>
                  <p className="max-w-2xl text-sm leading-7" style={{ color: '#78716c' }}>{t('ui.common.account_inactive')}</p>
                </div>
                <div className="flex items-center lg:justify-end">
                  <Link to="/dashboard" className="cand-btn cand-btn-primary">{t('ui.nav.dashboard')}</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout header={header} headerClassName="page-header-plain">
      <div className="candidate-page-content-start pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

          {/* Course grid */}
          <section className="grid gap-8 sm:grid-cols-2 xl:grid-cols-3">
            {loading ? <SkeletonCourseGrid count={6} /> : courses.length > 0 ? courses.map((course, idx) => {
              const categoryLabel = categoryLabels[course.category] ?? course.category?.replace(/_/g, ' ');
              const localizedTitle = locale === 'ar'
                ? (course.title_ar || course.title)
                : (course.title_fr || course.title);
              const localizedDescription = locale === 'ar'
                ? (course.description_ar || course.description)
                : (course.description_fr || course.description);

              return (
                <article key={course.id} className={`cand-course-card cand-lift cand-enter cand-d${Math.min(idx + 1, 9)}`}>
                  {/* Banner */}
                  <div
                    className="cand-course-banner"
                    style={course.cover_url ? {
                      backgroundImage: `linear-gradient(145deg, rgba(28,23,16,0.55), rgba(61,46,31,0.6)), url('${course.cover_url}')`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    } : undefined}
                  >
                    <span className="mb-auto inline-block self-start rounded-full px-3 py-1 text-[0.7rem] font-bold uppercase tracking-wider" style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(6px)', color: '#fef3c7' }}>
                      {categoryLabel}
                    </span>
                    <h3 className="mt-3 text-lg font-extrabold leading-snug tracking-tight text-white">{localizedTitle}</h3>
                  </div>

                  {/* Body */}
                  <div className="space-y-3 px-5 py-4">
                    <p className="line-clamp-2 text-sm leading-relaxed" style={{ color: '#78716c' }}>
                      {localizedDescription || t('ui.classroom.default_description')}
                    </p>
                    <div className="flex items-center gap-3 text-xs font-semibold" style={{ color: '#a16207' }}>
                      <span className="flex items-center gap-1">
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
                        {course.duration_minutes ? `${course.duration_minutes} min` : t('ui.classroom.free_duration')}
                      </span>
                      {course.has_audio && (
                        <span className="flex items-center gap-1 rounded-full px-2 py-0.5" style={{ background: '#fef3c7', color: '#92400e' }}>
                          <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></svg>
                          {t('ui.classroom.audio_included')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between border-t px-5 py-3" style={{ borderColor: 'rgba(214,196,172,0.25)' }}>
                    <Link to={`/quiz?chapter=${course.category}`} className="cand-btn cand-btn-ghost text-xs">{t('ui.classroom.take_quiz')}</Link>
                    <Link to={`/courses/${course.id}`} className="cand-btn cand-btn-primary text-xs">{t('ui.classroom.open')}</Link>
                  </div>
                </article>
              );
            }) : (
              <div className="cand-enter cand-d1 flex flex-col items-center justify-center rounded-[2rem] border-2 border-dashed px-10 py-14 text-center sm:col-span-2 xl:col-span-3" style={{ borderColor: 'rgba(214,196,172,0.5)', background: '#fffcf8' }}>
                <svg className="mb-4 h-10 w-10" style={{ color: '#d6c4ac' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                </svg>
                <p className="text-sm font-medium" style={{ color: '#78716c' }}>{t('ui.classroom.empty')}</p>
              </div>
            )}
          </section>

          {/* Pagination */}
          {lastPage > 1 && (
            <nav className="cand-enter cand-d5 mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: lastPage }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`cand-page-btn ${p === page ? 'cand-page-btn-active' : ''}`}
                >
                  {p}
                </button>
              ))}
            </nav>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
