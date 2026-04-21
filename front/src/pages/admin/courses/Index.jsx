import { useState, useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import { SkeletonCourseGrid } from '@/components/ui/Skeleton';
import api from '@/lib/api';

export default function CoursesIndex() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [flash, setFlash] = useState(location.state?.flash || null);
  const [courses, setCourses] = useState([]);
  const [categoryLabels, setCategoryLabels] = useState({});
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const page = parseInt(searchParams.get('page') || '1', 10);
  const category = searchParams.get('category') || '';

  useEffect(() => { if (location.state?.flash) window.history.replaceState({}, ''); }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (page > 1) params.set('page', page);
    if (category) params.set('category', category);
    api.get(`${apiBasePath}/courses?${params}`).then((data) => {
      setCourses(data.courses?.data || []);
      setTotal(data.courses?.total || 0);
      setLastPage(data.courses?.last_page || 1);
      setCategoryLabels(data.categoryLabels || {});
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [page, category]);

  const handleCategoryChange = (cat) => {
    const params = new URLSearchParams();
    if (cat) params.set('category', cat);
    setSearchParams(params);
  };

  const handlePageChange = (p) => {
    const params = new URLSearchParams(searchParams);
    if (p > 1) params.set('page', String(p)); else params.delete('page');
    setSearchParams(params);
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('ui.common.delete_confirm'))) return;
    await api.delete(`${apiBasePath}/courses/${id}`);
    setCourses((prev) => prev.filter((c) => c.id !== id));
    setTotal((prev) => prev - 1);
    setFlash({ status: t('ui.flash.course_deleted') });
  };

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <p className="kicker">{t('ui.admin_courses.kicker')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_courses.index_title')}</h2>
        <p className="text-sm text-slate-600">{t('ui.admin_courses.index_intro')}</p>
      </div>
      <Link to={`${adminBasePath}/courses/create`} className="btn-admin-entry">{t('ui.admin_courses.add')}</Link>
    </div>
  );

  return (
    <AppLayout header={header} flash={flash}>
      <div className="py-10">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          {/* Filters */}
          <div className="candidate-toolbar">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-semibold text-slate-600">{t('ui.admin_courses.category')}</label>
              <select className="form-input-auth max-w-xs" value={category} onChange={(e) => handleCategoryChange(e.target.value)}>
                <option value="">{t('ui.admin_courses.all_categories', 'Toutes les catégories')}</option>
                {Object.entries(categoryLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              {category && (
                <button onClick={() => handleCategoryChange('')} className="btn-ghost">{t('ui.admin_candidates.reset', 'Réinitialiser')}</button>
              )}
            </div>
            <div className="candidate-count">{total} {t('ui.admin_courses.count_label', 'cours')}</div>
          </div>

          {loading ? <SkeletonCourseGrid count={6} /> : courses.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-slate-300 bg-white/70 p-10 text-sm text-slate-500">{t('ui.admin_courses.empty')}</div>
          ) : courses.map((course) => (
            <div key={course.id} className="panel">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {course.cover_url && (
                    <img src={course.cover_url} alt="" className="h-14 w-14 rounded-xl object-cover" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{course.title_ar || course.title_fr || course.title}</p>
                    <p className="text-xs text-slate-500">
                      {categoryLabels[course.category] || course.category}
                      {course.duration_minutes ? ` • ${course.duration_minutes} ${t('ui.admin_courses.minutes')}` : ''}
                      {course.has_audio ? ` • 🔊` : ''}
                    </p>
                    <p className="text-xs text-slate-400">{course.is_active ? t('ui.admin_courses.active') : t('ui.admin_courses.inactive')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Link to={`${adminBasePath}/courses/${course.id}/edit`} className="btn-neutral">{t('ui.common.edit')}</Link>
                  <button onClick={() => handleDelete(course.id)} className="btn-danger">{t('ui.common.delete')}</button>
                </div>
              </div>
            </div>
          ))}

          {/* Pagination */}
          {lastPage > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button disabled={page <= 1} onClick={() => handlePageChange(page - 1)} className="btn-neutral disabled:opacity-40">← {t('ui.admin_candidates.prev', 'Précédent')}</button>
              <span className="text-sm text-slate-600">{page} / {lastPage}</span>
              <button disabled={page >= lastPage} onClick={() => handlePageChange(page + 1)} className="btn-neutral disabled:opacity-40">{t('ui.admin_candidates.next', 'Suivant')} →</button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
