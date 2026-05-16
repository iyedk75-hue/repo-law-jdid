import { useState, useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import { SkeletonCourseGrid } from '@/components/ui/Skeleton';
import Pagination from '@/components/ui/Pagination';
import Select from '@/components/ui/Select';
import api from '@/lib/api';
import { DEFAULT_PAGE_SIZE, normalizePageSize } from '@/lib/pagination';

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
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const page = parseInt(searchParams.get('page') || '1', 10);
  const rawPerPage = parseInt(searchParams.get('per_page') || String(DEFAULT_PAGE_SIZE), 10);
  const perPage = normalizePageSize(rawPerPage);
  const category = searchParams.get('category') || '';

  useEffect(() => {
    const currentPerPage = searchParams.get('per_page');
    if (!currentPerPage || currentPerPage === String(perPage)) return;
    const params = new URLSearchParams(searchParams);
    if (perPage === DEFAULT_PAGE_SIZE) params.delete('per_page');
    else params.set('per_page', String(perPage));
    setSearchParams(params, { replace: true });
  }, [perPage, searchParams, setSearchParams]);

  useEffect(() => {
    if (location.state?.flash) window.history.replaceState({}, '');
  }, []);

  useEffect(() => {
    if (hasLoaded) setRefreshing(true);
    else setLoading(true);
    const params = new URLSearchParams();
    if (page > 1) params.set('page', String(page));
    if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));
    if (category) params.set('category', category);
    api.get(`${apiBasePath}/courses?${params}`).then((data) => {
      setCourses(data.courses?.data || []);
      setTotal(data.courses?.total || 0);
      setLastPage(data.courses?.last_page || 1);
      setCategoryLabels(data.categoryLabels || {});
      setHasLoaded(true);
      setLoading(false);
      setRefreshing(false);
    }).catch(() => {
      setLoading(false);
      setRefreshing(false);
    });
  }, [page, perPage, category]);

  const handleCategoryChange = (cat) => {
    const params = new URLSearchParams();
    if (cat) params.set('category', cat);
    if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));
    setSearchParams(params);
  };

  const handlePageChange = (p) => {
    const params = new URLSearchParams(searchParams);
    if (p > 1) params.set('page', String(p));
    else params.delete('page');
    setSearchParams(params);
  };

  const handlePageSizeChange = (nextSize) => {
    const params = new URLSearchParams(searchParams);
    if (nextSize !== DEFAULT_PAGE_SIZE) params.set('per_page', String(nextSize));
    else params.delete('per_page');
    params.delete('page');
    setSearchParams(params);
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('ui.common.delete_confirm'))) return;
    await api.delete(`${apiBasePath}/courses/${id}`);
    setCourses((prev) => prev.filter((c) => c.id !== id));
    setTotal((prev) => prev - 1);
    setFlash({ status: t('ui.flash.course_deleted') });
  };

  return (
    <AppLayout flash={flash}>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.admin_courses.kicker')}
            title={t('ui.admin_courses.index_title')}
            intro={t('ui.admin_courses.index_intro')}
            className="!px-8 !py-9 sm:!py-10"
            contentClassName="gap-5"
            textClassName="space-y-2.5"
            titleClassName="text-3xl sm:text-4xl"
            introClassName="max-w-2xl text-[0.92rem]"
            sideContent={(
              <Link to={`${adminBasePath}/courses/create`} className="btn-admin-entry">
                {t('ui.admin_courses.add')}
              </Link>
            )}
          />
          <div className="candidate-toolbar">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-semibold text-slate-600">{t('ui.admin_courses.category')}</label>
              <Select
                className="max-w-xs"
                value={category}
                onChange={handleCategoryChange}
                options={[
                  { value: '', label: t('ui.admin_courses.all_categories', 'All categories') },
                  ...Object.entries(categoryLabels).map(([key, label]) => ({ value: key, label })),
                ]}
              />
              {category && (
                <button onClick={() => handleCategoryChange('')} className="btn-ghost">{t('ui.admin_candidates.reset', 'Reset')}</button>
              )}
            </div>
            <div className="candidate-count">{total} {t('ui.admin_courses.count_label', 'courses')}</div>
          </div>

          <div
            key={`courses-${page}-${perPage}`}
            className={`pagination-swap space-y-2 transition-opacity duration-200 ${refreshing ? 'opacity-70' : 'opacity-100'}`}
          >
            {loading && !hasLoaded ? <SkeletonCourseGrid count={6} /> : courses.length === 0 ? (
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
                      {course.has_audio ? ' • 🔊' : ''}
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

            <Pagination
              page={page}
              lastPage={lastPage}
              onPageChange={handlePageChange}
              pageSize={perPage}
              onPageSizeChange={handlePageSizeChange}
            />
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
