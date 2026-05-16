import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import { SkeletonTable } from '@/components/ui/Skeleton';
import AdminSearchField from '@/components/ui/AdminSearchField';
import Pagination from '@/components/ui/Pagination';
import Select from '@/components/ui/Select';
import api from '@/lib/api';
import { parseApiDate } from '@/lib/datetime';
import { DEFAULT_PAGE_SIZE, normalizePageSize } from '@/lib/pagination';

export default function LogsIndex() {
  const { t, i18n } = useTranslation();
  const { apiBasePath, adminBasePath } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [logs, setLogs] = useState([]);
  const [schools, setSchools] = useState([]);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const search = searchParams.get('q') || '';
  const role = searchParams.get('role') || '';
  const schoolId = searchParams.get('auto_school_id') || '';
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
    if (hasLoaded) setRefreshing(true);
    else setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (role) params.set('role', role);
    if (schoolId) params.set('auto_school_id', schoolId);
    if (page > 1) params.set('page', String(page));
    if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));

    api.get(`${apiBasePath}/logs?${params}`).then((data) => {
      setLogs(data.logs?.data || []);
      setTotal(data.logs?.total || 0);
      setLastPage(data.logs?.last_page || 1);
      setSchools(data.schools || []);
      setHasLoaded(true);
      setLoading(false);
      setRefreshing(false);
    }).catch(() => {
      setLoading(false);
      setRefreshing(false);
    });
  }, [search, role, schoolId, page, perPage]);

  const handleSearch = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const params = new URLSearchParams();
    const q = (fd.get('q') || '').trim();
    const r = fd.get('role');
    const sid = fd.get('auto_school_id');
    if (q) params.set('q', q);
    if (r) params.set('role', r);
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

  const hasFilters = search || role || schoolId;
  const resetHref = perPage !== DEFAULT_PAGE_SIZE ? `${adminBasePath}/logs?per_page=${perPage}` : `${adminBasePath}/logs`;

  const roleLabel = (role) => {
    const map = { super_admin: t('ui.admin_logs.role_super_admin'), admin: t('ui.admin_logs.role_admin'), candidate: t('ui.admin_logs.role_candidate') };
    return map[role] || role;
  };

  const rolePillClass = (role) => {
    if (role === 'super_admin') return 'bg-purple-50 text-purple-700 border-purple-200';
    if (role === 'admin') return 'bg-sky-50 text-sky-700 border-sky-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  const deviceIdLabel = i18n.language?.startsWith('fr')
    ? 'ID appareil'
    : i18n.language?.startsWith('ar')
      ? 'معرف الجهاز'
      : 'Device ID';

  return (
    <AppLayout>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.admin_logs.kicker')}
            title={t('ui.admin_logs.title')}
            intro={t('ui.admin_logs.intro')}
            className="!px-8 !py-9 sm:!py-10"
            contentClassName="gap-5"
            textClassName="space-y-2.5"
            titleClassName="text-3xl sm:text-4xl"
            introClassName="max-w-2xl text-[0.92rem]"
          />
          <div className="candidate-toolbar">
            <form onSubmit={handleSearch} className="candidate-search">
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="filter_role" className="text-sm font-semibold text-slate-600">{t('ui.admin_logs.filter_role')}</label>
                <Select
                  id="filter_role"
                  name="role"
                  className="max-w-xs"
                  value={role}
                  onChange={(nextValue, __, meta) => {
                    const formData = meta.form ? new FormData(meta.form) : null;
                    const params = new URLSearchParams();
                    const qValue = String(formData?.get('q') || '').trim();
                    const schoolValue = String(formData?.get('auto_school_id') || schoolId);
                    if (qValue) params.set('q', qValue);
                    if (nextValue) params.set('role', nextValue);
                    if (schoolValue) params.set('auto_school_id', schoolValue);
                    if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));
                    setSearchParams(params);
                  }}
                  options={[
                    { value: '', label: t('ui.admin_logs.all_roles') },
                    { value: 'super_admin', label: t('ui.admin_logs.role_super_admin') },
                    { value: 'admin', label: t('ui.admin_logs.role_admin') },
                    { value: 'candidate', label: t('ui.admin_logs.role_candidate') },
                  ]}
                />
              </div>
              {schools.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="filter_school" className="text-sm font-semibold text-slate-600">{t('ui.admin_logs.filter_school')}</label>
                  <Select
                    id="filter_school"
                    name="auto_school_id"
                    className="max-w-xs"
                    value={schoolId}
                    onChange={(nextValue, __, meta) => {
                      const formData = meta.form ? new FormData(meta.form) : null;
                      const params = new URLSearchParams();
                      const qValue = String(formData?.get('q') || '').trim();
                      const roleValue = String(formData?.get('role') || role);
                      if (qValue) params.set('q', qValue);
                      if (roleValue) params.set('role', roleValue);
                      if (nextValue) params.set('auto_school_id', nextValue);
                      if (perPage !== DEFAULT_PAGE_SIZE) params.set('per_page', String(perPage));
                      setSearchParams(params);
                    }}
                    options={[
                      { value: '', label: t('ui.admin_logs.all_schools') },
                      ...schools.map((s) => ({ value: s.id, label: s.name })),
                    ]}
                  />
                </div>
              )}
              <AdminSearchField
                defaultValue={search}
                placeholder={t('ui.admin_logs.search_placeholder')}
                submitLabel={t('ui.admin_logs.search')}
              />
              {hasFilters && (
                <Link to={resetHref} className="btn-ghost">{t('ui.admin_logs.reset')}</Link>
              )}
            </form>
            <div className="candidate-count">{total} {t('ui.admin_logs.count_label')}</div>
          </div>

          <div
            key={`logs-${page}-${perPage}`}
            className={`pagination-swap space-y-6 transition-opacity duration-200 ${refreshing ? 'opacity-70' : 'opacity-100'}`}
          >
            {loading && !hasLoaded ? (
              <SkeletonTable rows={6} cols={5} />
            ) : logs.length === 0 ? (
              <div className="rounded-[2rem] border border-dashed border-slate-300 bg-white/70 p-10 text-sm text-slate-500">
                {t('ui.admin_logs.empty')}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">{t('ui.admin_logs.col_action')}</th>
                      <th className="px-4 py-3">{t('ui.admin_logs.col_user')}</th>
                      <th className="px-4 py-3">{t('ui.admin_logs.col_role')}</th>
                      <th className="px-4 py-3">{t('ui.admin_logs.col_type')}</th>
                      <th className="px-4 py-3">{t('ui.admin_logs.col_ip')}</th>
                      <th className="px-4 py-3">{deviceIdLabel}</th>
                      <th className="px-4 py-3">{t('ui.admin_logs.col_os')}</th>
                      <th className="px-4 py-3">{t('ui.admin_logs.col_datetime')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                            {t('ui.admin_logs.action_login')}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{log.user_name}</div>
                          <div className="text-xs text-slate-400">{log.user_email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${rolePillClass(log.user_role)}`}>
                            {roleLabel(log.user_role)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{log.device_type}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{log.ip_address}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{log.device_id || '-'}</td>
                        <td className="px-4 py-3 text-slate-700">{log.os}</td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {log.created_at ? parseApiDate(log.created_at)?.toLocaleString() : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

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
