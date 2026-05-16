import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import { SkeletonList } from '@/components/ui/Skeleton';
import api from '@/lib/api';

export default function QuestionsIndex() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const location = useLocation();
  const [flash, setFlash] = useState(location.state?.flash || null);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [questionsLoading, setQuestionsLoading] = useState(false);

  useEffect(() => { if (location.state?.flash) window.history.replaceState({}, ''); }, []);

  // Load categories
  useEffect(() => {
    api.get(`${apiBasePath}/questions/categories`).then((data) => {
      setCategories(data.categories || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [apiBasePath]);

  // Load questions when category changes
  useEffect(() => {
    if (selectedCategory === null) {
      setQuestions([]);
      return;
    }
    setQuestionsLoading(true);
    api.get(`${apiBasePath}/questions?category=${selectedCategory}`).then((data) => {
      setQuestions(data.questions?.data || data.questions || []);
      setQuestionsLoading(false);
    }).catch(() => setQuestionsLoading(false));
  }, [selectedCategory, apiBasePath]);

  const handleDelete = async (id) => {
    if (!window.confirm(t('ui.common.delete_confirm'))) return;
    await api.delete(`${apiBasePath}/questions/${id}`);
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    // Update category count
    setCategories((prev) => prev.map((c) => c.key === selectedCategory ? { ...c, count: Math.max(0, c.count - 1) } : c));
    setFlash({ status: t('ui.flash.question_deleted') });
  };

  const totalQuestions = categories.reduce((sum, c) => sum + c.count, 0);

  return (
    <AppLayout flash={flash}>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.nav.questions')}
            title={t('ui.admin_questions.index_title')}
            intro={t('ui.admin_questions.index_intro')}
            className="!px-8 !py-9 sm:!py-10"
            contentClassName="gap-5"
            textClassName="space-y-2.5"
            titleClassName="text-3xl sm:text-4xl"
            introClassName="max-w-2xl text-[0.92rem]"
            sideContent={selectedCategory ? (
              <Link to={`${adminBasePath}/questions/create?chapter=${selectedCategory}`} className="btn-admin-entry">
                {t('ui.admin_questions.add')}
              </Link>
            ) : null}
          />
          {loading ? <SkeletonList rows={5} /> : (
            <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
              {/* Chapter sidebar */}
              <div className="space-y-2">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{t('ui.admin_questions.chapter')} ({totalQuestions})</p>
                {categories.map((cat) => (
                  <button
                    key={cat.key}
                    onClick={() => setSelectedCategory(cat.key)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition ${
                      selectedCategory === cat.key
                        ? 'border-orange-300 bg-orange-50 text-orange-700 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{cat.label}</span>
                    <span className={`ml-2 inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                      selectedCategory === cat.key ? 'bg-orange-200 text-orange-800' : 'bg-slate-100 text-slate-500'
                    }`}>{cat.count}</span>
                  </button>
                ))}
              </div>

              {/* Questions panel */}
              <div className="space-y-4">
                {selectedCategory === null ? (
                  <div className="flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-slate-300 bg-white/70 py-20 text-center">
                    <svg className="h-12 w-12 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 18h.01" /><path d="M9.09 9a3 3 0 0 1 5.82 1c0 2-3 2-3 4" /><circle cx="12" cy="12" r="9" />
                    </svg>
                    <p className="mt-4 text-sm font-semibold text-slate-500">{t('ui.admin_questions.select_chapter')}</p>
                    <p className="mt-1 text-xs text-slate-400">{t('ui.admin_questions.select_chapter_hint')}</p>
                  </div>
                ) : questionsLoading ? (
                  <SkeletonList rows={4} />
                ) : questions.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-[2rem] border border-dashed border-slate-300 bg-white/70 py-16 text-center">
                    <p className="text-sm text-slate-500">{t('ui.admin_questions.empty')}</p>
                    <Link to={`${adminBasePath}/questions/create?chapter=${selectedCategory}`} className="btn-primary mt-4">{t('ui.admin_questions.add')}</Link>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-slate-600">
                        {questions.length} {t('ui.admin_questions.question_count')}
                      </p>
                    </div>
                    {questions.map((question) => (
                      <div key={question.id} className="panel">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold text-slate-900">{question.question_text}</h3>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {question.image_url && <img src={question.image_url} className="h-16 rounded-xl border border-slate-200 object-cover" />}
                              {question.response_time_seconds && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
                                  {question.response_time_seconds}s
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`status-pill status-pill-${question.is_active ? 'emerald' : 'slate'}`}>
                              {question.is_active ? t('ui.common.active') : t('ui.common.inactive')}
                            </span>
                            <Link to={`${adminBasePath}/questions/${question.id}/edit`} className="btn-neutral">{t('ui.common.edit')}</Link>
                            <button onClick={() => handleDelete(question.id)} className="btn-danger">{t('ui.common.delete')}</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
