import { useState, useEffect } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import { SkeletonList } from '@/components/ui/Skeleton';
import AdminSearchField from '@/components/ui/AdminSearchField';
import Pagination from '@/components/ui/Pagination';
import Select from '@/components/ui/Select';
import api from '@/lib/api';
import { DEFAULT_PAGE_SIZE, normalizePageSize } from '@/lib/pagination';

export default function CandidatesIndex() {
  const { t } = useTranslation();
  const { isSuperAdmin, adminBasePath, apiBasePath } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [flash, setFlash] = useState(location.state?.flash || null);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKey = (e) => { if (e.key === 'Escape') setLightboxUrl(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lightboxUrl]);

  useEffect(() => { if (location.state?.flash) window.history.replaceState({}, ''); }, []);

  const [candidates, setCandidates] = useState([]);
  const [schools, setSchools] = useState([]);
  const [schoolQuota, setSchoolQuota] = useState(null);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const search = searchParams.get('q') || '';
  const schoolId = searchParams.get('auto_school_id') || '';
  const rawPerPage = parseInt(searchParams.get('per_page') || String(DEFAULT_PAGE_SIZE), 10);
  const page = parseInt(searchParams.get('page') || '1', 10);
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
    let cancelled = false;
    if (hasLoaded) setRefreshing(true);
    else setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (schoolId) params.set('auto_school_id', schoolId);
    if (page > 1) params.set('page', String(page));
    if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));

    api.get(`${apiBasePath}/candidates?${params}`).then((data) => {
      if (cancelled) return;
      setCandidates(data.candidates?.data || data.candidates || []);
      setSchools(data.schools || []);
      setSchoolQuota(data.schoolQuota || null);
      setTotal(data.candidates?.total || data.total || 0);
      setLastPage(data.candidates?.last_page || 1);
      setHasLoaded(true);
      setLoading(false);
      setRefreshing(false);
    }).catch(() => {
      if (!cancelled) {
        setLoading(false);
        setRefreshing(false);
      }
    });
    return () => { cancelled = true; };
  }, [search, schoolId, page, perPage]);

  const handleSearch = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const params = new URLSearchParams();
    const q = (fd.get('q') || '').trim();
    const sid = fd.get('auto_school_id');
    if (q) params.set('q', q);
    if (sid) params.set('auto_school_id', sid);
    if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));
    setSearchParams(params);
  };

  const handlePageChange = (p) => {
    const params = new URLSearchParams(searchParams);
    if (p > 1) params.set('page', String(p)); else params.delete('page');
    setSearchParams(params);
  };

  const handlePageSizeChange = (nextSize) => {
    const params = new URLSearchParams(searchParams);
    if (nextSize !== DEFAULT_PAGE_SIZE) params.set('per_page', String(nextSize)); else params.delete('per_page');
    params.delete('page');
    setSearchParams(params);
  };

  const resetHref = perPage !== DEFAULT_PAGE_SIZE ? `${adminBasePath}/candidates?per_page=${perPage}` : `${adminBasePath}/candidates`;

  const handleDeactivate = async (id) => {
    if (!window.confirm(t('ui.admin_candidates.deactivate_confirm'))) return;
    await api.patch(`${apiBasePath}/candidates/${id}/deactivate`);
    setCandidates((prev) => prev.map((c) => c.id === id ? { ...c, status: 'inactive' } : c));
    setFlash({ status: t('ui.flash.candidate_deactivated') });
  };

  const handleActivate = async (id) => {
    if (!window.confirm(t('ui.admin_candidates.activate_confirm'))) return;
    await api.patch(`${apiBasePath}/candidates/${id}/activate`);
    setCandidates((prev) => prev.map((c) => c.id === id ? { ...c, status: 'active' } : c));
    setFlash({ status: t('ui.flash.candidate_activated') });
  };

  const handleForceLogout = async (id) => {
    if (!window.confirm(t('ui.admin_candidates.force_logout_confirm'))) return;
    try {
      await api.post(`/super-admin/force-logout/${id}`);
      setFlash({ status: t('ui.flash.user_force_logged_out') });
    } catch {
      setFlash({ status: t('ui.flash.user_force_logout_failed') });
    }
  };

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <p className="kicker">{t('ui.admin_candidates.kicker')}</p>
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_candidates.index_title')}</h2>
        <p className="max-w-xl text-sm leading-6 text-slate-600">{t('ui.admin_candidates.index_intro')}</p>
      </div>
      {schoolQuota && !isSuperAdmin && schoolQuota.current_candidates >= schoolQuota.max_candidates ? (
        <span className="btn-admin-entry opacity-50 cursor-not-allowed" title={t('ui.admin_candidates.quota_reached')}>{t('ui.admin_candidates.add')}</span>
      ) : (
        <Link to={`${adminBasePath}/candidates/create`} className="btn-admin-entry">{t('ui.admin_candidates.add')}</Link>
      )}
    </div>
  );

  return (
    <AppLayout header={header} flash={flash}>
      <div className="py-10">
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          {schoolQuota && (
            <div className="flash-banner flash-banner-danger">
              {t('ui.admin_candidates.max_candidates_allowed', { count: schoolQuota.max_candidates })}
              {' '}
              {t('ui.admin_candidates.max_candidates_current', { count: schoolQuota.current_candidates ?? 0 })}
            </div>
          )}
          <div className="candidate-toolbar">
            <form onSubmit={handleSearch} className="candidate-search">
              {isSuperAdmin && schools.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="auto_school_id" className="text-sm font-semibold text-slate-600">{t('ui.admin_candidates.school')}</label>
                  <Select
                    id="auto_school_id"
                    name="auto_school_id"
                    className="max-w-xs"
                    value={schoolId}
                    onChange={(nextValue, __, meta) => {
                      const formData = meta.form ? new FormData(meta.form) : null;
                      const params = new URLSearchParams();
                      const qValue = String(formData?.get('q') || '').trim();
                      if (qValue) params.set('q', qValue);
                      if (nextValue) params.set('auto_school_id', nextValue);
                      if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));
                      setSearchParams(params);
                    }}
                    options={[
                      { value: '', label: t('ui.admin_candidates.all_schools') },
                      ...schools.map((s) => ({ value: s.id, label: s.name })),
                    ]}
                  />
                </div>
              )}
              <AdminSearchField
                defaultValue={search}
                placeholder={t('ui.admin_candidates.search_placeholder')}
                submitLabel={t('ui.admin_candidates.search')}
              />
              {(search || schoolId) && (
                <Link to={resetHref} className="btn-ghost">{t('ui.admin_candidates.reset')}</Link>
              )}
            </form>
            <div className="candidate-count">{total} {t('ui.admin_candidates.count_label')}</div>
          </div>

          <div
            key={`candidates-${page}-${perPage}`}
            className={`pagination-swap space-y-4 transition-opacity duration-200 ${refreshing ? 'opacity-70' : 'opacity-100'}`}
          >
            <section className="candidate-list">
              {loading && !hasLoaded ? (
                <SkeletonList rows={5} />
              ) : candidates.length === 0 ? (
                <div className="rounded-[2rem] border border-dashed border-slate-300 bg-white/70 p-10 text-sm text-slate-500">
                  <p className="text-sm font-semibold text-slate-700">{t('ui.admin_candidates.empty')}</p>
                </div>
              ) : candidates.map((candidate) => {
                const statusLabel = (candidate.status || 'active') === 'active' ? t('ui.admin_candidates.status_active') : t('ui.admin_candidates.status_inactive');
                return (
                  <article key={candidate.id} className="candidate-row">
                    <div className="candidate-row-main">
                      <div className="candidate-avatar candidate-avatar-lg">
                        {candidate.profile_avatar_url
                          ? (
                            <img
                              src={candidate.profile_avatar_url}
                              alt={candidate.name}
                              className="h-full w-full object-cover cursor-pointer"
                              onClick={() => setLightboxUrl(candidate.profile_avatar_url)}
                              title={t('ui.admin_candidates.view_photo') || 'View photo'}
                            />
                          )
                          : candidate.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div className="candidate-identity">
                        <div className="candidate-name">
                          <h3>{candidate.name}</h3>
                          <span className={`status-pill status-pill-${(candidate.status || 'active') === 'active' ? 'emerald' : 'slate'}`}>{statusLabel}</span>
                        </div>
                        <p className="candidate-meta">
                          <span>{candidate.email}</span>
                          {candidate.phone && <span> &bull; {candidate.phone}</span>}
                        </p>
                        <p className="candidate-sub">
                          {candidate.auto_school_name && <span className="font-semibold text-orange-600">{candidate.auto_school_name}</span>}
                        </p>
                      </div>
                    </div>
                    <div className="candidate-row-actions">
                      <Link to={`${adminBasePath}/candidates/${candidate.id}`} className="btn-ghost">{t('ui.admin_candidates.view')}</Link>
                      <Link to={`${adminBasePath}/candidates/${candidate.id}/edit`} className="btn-neutral">{t('ui.admin_candidates.edit')}</Link>
                      {isSuperAdmin && (
                        <button onClick={() => handleForceLogout(candidate.id)} className="btn-warning" title={t('ui.admin_candidates.force_logout')}>{t('ui.admin_candidates.force_logout')}</button>
                      )}
                      {isSuperAdmin && ((candidate.status || 'active') === 'active' ? (
                        <button onClick={() => handleDeactivate(candidate.id)} className="btn-danger">{t('ui.admin_candidates.deactivate')}</button>
                      ) : (
                        <button onClick={() => handleActivate(candidate.id)} className="btn-success">{t('ui.admin_candidates.activate')}</button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>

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
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-sm"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Photo plein écran"
        >
          <button
            className="absolute top-4 end-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25"
            onClick={() => setLightboxUrl(null)}
            aria-label="Fermer"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
          <img
            src={lightboxUrl}
            alt=""
            className="max-h-[90vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </AppLayout>
  );
}
