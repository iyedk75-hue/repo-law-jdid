import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AppLayout from '@/layouts/AppLayout';
import Pagination from '@/components/ui/Pagination';
import Loader from '@/components/ui/Loader';
import api from '@/lib/api';
import { parseApiDate } from '@/lib/datetime';
import { DEFAULT_PAGE_SIZE, normalizePageSize } from '@/lib/pagination';

export default function QuizHistory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const rawPerPage = parseInt(searchParams.get('per_page') || String(DEFAULT_PAGE_SIZE), 10);
  const perPage = normalizePageSize(rawPerPage);

  useEffect(() => {
    const currentPerPage = searchParams.get('per_page');
    if (!currentPerPage || currentPerPage === String(perPage)) return;
    const params = new URLSearchParams(searchParams);
    if (perPage === DEFAULT_PAGE_SIZE) params.delete('per_page');
    else params.set('per_page', String(perPage));
    setSearchParams(params, { replace: true });
  }, [perPage, searchParams, setSearchParams]);

  useEffect(() => {
    if (data) setRefreshing(true);
    else setLoading(true);
    const params = new URLSearchParams();
    if (page > 1) params.set('page', String(page));
    if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));
    api.get(`/candidate/quiz/history?${params}`)
      .then(setData)
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [page, perPage]);

  const handlePageChange = (nextPage) => {
    const params = new URLSearchParams(searchParams);
    if (nextPage > 1) params.set('page', String(nextPage)); else params.delete('page');
    setSearchParams(params);
  };

  const handlePageSizeChange = (nextSize) => {
    const params = new URLSearchParams(searchParams);
    if (nextSize !== DEFAULT_PAGE_SIZE) params.set('per_page', String(nextSize)); else params.delete('per_page');
    params.delete('page');
    setSearchParams(params);
  };

  const sessions = data?.sessions?.data ?? [];
  const lastPage = data?.sessions?.last_page ?? 1;
  const bestChapter = data?.bestChapter;
  const weakestChapter = data?.weakestChapter;
  const chapterStats = data?.chapterStats ?? [];

  const header = (
    <div className="cand-hero-bg candidate-page-hero quiz-page-hero cand-enter cand-d1 rounded-[2rem] px-8 py-10 text-center">
      <p className="cand-overline">الاختبار</p>
      <h2 className="cand-display mt-2 text-3xl sm:text-4xl">سجل الاختبارات</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#78716c]">
        راجع جميع نتائج اختباراتك السابقة.
      </p>
    </div>
  );

  if (loading && !data) {
    return (
      <AppLayout header={header} headerClassName="page-header-plain">
        <Loader variant="inline" showOrbit={false} />
      </AppLayout>
    );
  }

  const startQuiz = async (chapterKey) => {
    await api.post('/candidate/quiz/start', { chapter: chapterKey });
    window.location.href = '/quiz';
  };

  const pillStyles = {
    green:  'bg-emerald-50 text-[#059669] ring-1 ring-emerald-200/60',
    amber:  'bg-amber-50 text-[#a16207] ring-1 ring-amber-200/60',
    rose:   'bg-rose-50 text-rose-600 ring-1 ring-rose-200/60',
  };

  return (
    <AppLayout header={header} headerClassName="page-header-plain">
      <div className="candidate-page-content-start pb-10">
        <div className="mx-auto max-w-4xl space-y-8 px-4 sm:px-6 lg:px-8">

          {/* ── Best / Weakest chapter highlight ── */}
          {(bestChapter || weakestChapter) && (
            <section className="cand-enter cand-d1 grid gap-5 sm:grid-cols-2">
              {bestChapter && (
                <div className="cand-card-dark cand-grain cand-lift rounded-2xl p-6">
                  <div className="mb-4 inline-flex h-8 items-center rounded-full bg-[#059669]/20 px-3 text-xs font-bold tracking-wide text-emerald-400">
                    أفضل فصل
                  </div>
                  <h3 className="text-xl font-extrabold text-white sm:text-2xl">
                    {bestChapter.label}
                  </h3>
                  <p className="mt-3 font-[Outfit] text-3xl font-extrabold text-emerald-400">
                    {bestChapter.percentage}%
                  </p>
                  <p className="mt-2 text-sm text-white/60">
                    عبر {bestChapter.attempts} {bestChapter.attempts > 1 ? 'محاولات' : 'محاولة'}
                  </p>
                </div>
              )}

              {weakestChapter && (
                <div className="cand-card cand-lift rounded-2xl border-[#d97706]/25 p-6">
                  <div className="mb-4 inline-flex h-8 items-center rounded-full bg-amber-100 px-3 text-xs font-bold tracking-wide text-[#a16207]">
                    فصل يحتاج إلى تقوية
                  </div>
                  <h3 className="text-xl font-extrabold text-[#1c1917] sm:text-2xl">
                    {weakestChapter.label}
                  </h3>
                  <p className="mt-3 font-[Outfit] text-3xl font-extrabold text-[#a16207]">
                    {weakestChapter.percentage}%
                  </p>
                  <p className="mt-2 text-sm text-[#78716c]">
                    عبر {weakestChapter.attempts} {weakestChapter.attempts > 1 ? 'محاولات' : 'محاولة'}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => startQuiz(weakestChapter.key)}
                      className="cand-btn-primary"
                    >
                      أعد هذا الفصل
                    </button>
                    {weakestChapter.related_course_url && (
                      <Link to={weakestChapter.related_course_url} className="cand-btn-ghost">
                        عرض درس هذا الفصل
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ── Chapter stats grid ── */}
          {chapterStats.length > 0 && (
            <section className="cand-enter cand-d2 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {chapterStats.map((cs, i) => (
                <div
                  key={cs.label}
                  className={`cand-card cand-lift cand-enter cand-d${Math.min(i + 3, 9)} rounded-2xl p-6`}
                >
                  <p className="cand-overline">{cs.label}</p>
                  <p className="mt-3 font-[Outfit] text-4xl font-extrabold text-[#1c1917]">
                    {cs.percentage}<span className="text-lg text-[#78716c]">%</span>
                  </p>
                  <p className="mt-2 text-sm text-[#78716c]">
                    المجموع التراكمي: {cs.score} / {cs.total_questions}
                  </p>
                  <p className="mt-1 text-xs text-[#78716c]/70">
                    {cs.attempts} {cs.attempts > 1 ? 'محاولات' : 'محاولة'}
                  </p>
                </div>
              ))}
            </section>
          )}

          {/* ── Session history list ── */}
          <div
            key={`quiz-history-${page}-${perPage}`}
            className={`pagination-swap space-y-4 transition-opacity duration-200 ${refreshing ? 'opacity-70' : 'opacity-100'}`}
          >
            {sessions.length > 0 ? (
            <section className="space-y-4">
              {sessions.map((s, i) => {
                const pct = s.total_questions > 0 ? Math.round((s.score / s.total_questions) * 100) : 0;
                const pillKey = pct >= 70 ? 'green' : pct >= 50 ? 'amber' : 'rose';
                const pillLabel = pct >= 70 ? 'جيد' : pct >= 50 ? 'متوسط' : 'يحتاج مراجعة';
                return (
                  <div
                    key={s.id}
                    className={`cand-card cand-enter cand-d${Math.min(i + 1, 9)} rounded-2xl p-5`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0">
                        {s.question_category && (
                          <p className="cand-overline mb-1">{s.chapter_label}</p>
                        )}
                        <p className="text-base font-bold text-[#1c1917]">
                          النتيجة: {s.score} / {s.total_questions}
                          <span className="ms-2 text-sm font-medium text-[#78716c]">({pct}%)</span>
                        </p>
                        <p className="mt-1 text-xs text-[#78716c]">
                          {parseApiDate(s.completed_at)?.toLocaleDateString('ar-TN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${pillStyles[pillKey]}`}
                      >
                        {pillLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </section>
          ) : (
            <div className="cand-card cand-enter cand-d1 rounded-2xl p-8 text-center">
              <p className="text-sm text-[#78716c]">لا يوجد أي اختبار مكتمل حاليًا.</p>
              <Link to="/quiz" className="cand-btn-primary mt-5 inline-block">
                ابدأ اختبارًا
              </Link>
            </div>
          )}

          {/* ── Pagination ── */}
            <Pagination
              page={page}
              lastPage={lastPage}
              onPageChange={handlePageChange}
              pageSize={perPage}
              onPageSizeChange={handlePageSizeChange}
              className="cand-enter cand-d3"
            />
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
