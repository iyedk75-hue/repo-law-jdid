import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import { SkeletonList } from '@/components/ui/Skeleton';
import api from '@/lib/api';

export default function AutoSchoolsIndex() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const location = useLocation();
  const [flash, setFlash] = useState(location.state?.flash || null);
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (location.state?.flash) window.history.replaceState({}, ''); }, []);

  useEffect(() => {
    api.get(`${apiBasePath}/auto-schools`).then((data) => {
      setSchools(data.schools?.data || data.schools || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleDeactivate = async (id) => {
    if (!window.confirm(t('ui.admin_auto_schools.deactivate_confirm'))) return;
    await api.patch(`${apiBasePath}/auto-schools/${id}/deactivate`);
    setSchools((prev) => prev.map((s) => s.id === id ? { ...s, is_active: false, admin_status: 'inactive' } : s));
    setFlash({ status: t('ui.flash.school_deactivated') });
  };

  const handleActivate = async (id) => {
    if (!window.confirm(t('ui.admin_auto_schools.activate_confirm'))) return;
    await api.patch(`${apiBasePath}/auto-schools/${id}/activate`);
    setSchools((prev) => prev.map((s) => s.id === id ? { ...s, is_active: true, admin_status: 'active' } : s));
    setFlash({ status: t('ui.flash.school_activated') });
  };

  const handleForceLogout = async (adminId) => {
    if (!window.confirm(t('ui.admin_auto_schools.force_logout_confirm'))) return;
    try {
      await api.post(`/super-admin/force-logout/${adminId}`);
      setFlash({ status: t('ui.flash.user_force_logged_out') });
    } catch {
      setFlash({ status: t('ui.flash.user_force_logout_failed') });
    }
  };

  return (
    <AppLayout flash={flash}>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.nav.auto_schools')}
            title={t('ui.admin_auto_schools.index_title')}
            intro={t('ui.admin_auto_schools.index_intro')}
            className="!px-8 !py-9 sm:!py-10"
            contentClassName="gap-5"
            textClassName="space-y-2.5"
            titleClassName="text-3xl sm:text-4xl"
            introClassName="max-w-2xl text-[0.92rem]"
            sideContent={(
              <Link to={`${adminBasePath}/auto-schools/create`} className="btn-admin-entry">
                {t('ui.admin_auto_schools.add')}
              </Link>
            )}
          />
          {loading ? <SkeletonList rows={4} /> : schools.length === 0 ? (
            <div className="rounded-[2rem] border border-dashed border-slate-300 bg-white/70 p-10 text-sm text-slate-500">{t('ui.admin_auto_schools.empty')}</div>
          ) : schools.map((school) => {
            const isEffectiveActive = school.is_active !== false && school.admin_status !== 'inactive';
            return (
              <div key={school.id} className="panel">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{school.name}</h3>
                    <span className={`status-pill status-pill-${isEffectiveActive ? 'emerald' : 'slate'}`}>
                      {isEffectiveActive ? t('ui.admin_auto_schools.status_active') : t('ui.admin_auto_schools.status_inactive')}
                    </span>
                    {school.city && <p className="text-xs text-slate-500">{school.city}</p>}
                    {school.address && <p className="text-xs text-slate-500">{school.address}</p>}
                    {school.admin_email && <p className="text-xs text-slate-400">{t('ui.admin_auto_schools.admin_label')}: {school.admin_email}</p>}
                    <p className="text-xs text-slate-400">{school.candidate_count ?? 0} {t('ui.admin_candidates.count_label')}</p>
                    <p className="text-xs text-slate-400">
                      {t('ui.admin_auto_schools.max_candidates')}: {t('ui.admin_auto_schools.max_candidates_info', { current: school.candidate_count ?? 0, max: school.max_candidates ?? 0 })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link to={`${adminBasePath}/auto-schools/${school.id}/edit`} className="btn-neutral">{t('ui.common.edit')}</Link>
                    {school.admin_id && (
                      <button onClick={() => handleForceLogout(school.admin_id)} className="btn-warning" title={t('ui.admin_auto_schools.force_logout')}>
                        {t('ui.admin_auto_schools.force_logout')}
                      </button>
                    )}
                    {isEffectiveActive ? (
                      <button onClick={() => handleDeactivate(school.id)} className="btn-danger">{t('ui.admin_auto_schools.deactivate')}</button>
                    ) : (
                      <button onClick={() => handleActivate(school.id)} className="btn-success">{t('ui.admin_auto_schools.activate')}</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
