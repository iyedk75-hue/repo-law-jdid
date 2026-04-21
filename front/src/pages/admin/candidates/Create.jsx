import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import CandidateForm from './CandidateForm';
import api from '@/lib/api';

export default function CandidatesCreate() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [schools, setSchools] = useState([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState('');
  const [selectedSchoolQuota, setSelectedSchoolQuota] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    api.get(`${apiBasePath}/candidates/create`).then((data) => {
      setSchools(data.schools || []);
      const initialSchoolId = data.schools?.length === 1 ? data.schools[0].id : '';
      setSelectedSchoolId(initialSchoolId);
      if (initialSchoolId) {
        setSelectedSchoolQuota((data.schools || []).find((school) => school.id === initialSchoolId) || null);
      } else {
        setSelectedSchoolQuota(null);
      }
    }).catch((err) => {
      const flashMessage = err?.message?.startsWith('School has reached its candidate quota')
        ? t('ui.admin_candidates.quota_reached')
        : '';
      navigate(`${adminBasePath}/candidates`, flashMessage
        ? { state: { flash: { status: flashMessage } } }
        : undefined);
    });
  }, [apiBasePath, adminBasePath, navigate, t]);

  useEffect(() => {
    if (!selectedSchoolId) {
      setSelectedSchoolQuota(null);
      return;
    }
    setSelectedSchoolQuota(schools.find((school) => school.id === selectedSchoolId) || null);
  }, [schools, selectedSchoolId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    setFormError('');
    const formData = new FormData(e.target);
    try {
      await api.post(`${apiBasePath}/candidates`, formData);
      navigate(`${adminBasePath}/candidates`, { state: { flash: { status: t('ui.flash.candidate_created') } } });
    } catch (err) {
      if (Object.keys(err.errors || {}).length > 0) {
        setErrors(err.errors);
      } else if (err.message) {
        setErrors({ auto_school_id: [err.message] });
        setFormError(err.message);
      }
    } finally {
      setProcessing(false);
    }
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.admin_candidates.kicker')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_candidates.create_title')}</h2>
      </div>
      <Link to={`${adminBasePath}/candidates`} className="btn-ghost">{t('ui.admin_candidates.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              {formError && <div className="flash-banner flash-banner-danger">{formError}</div>}
              {selectedSchoolQuota && (
                <div className="flash-banner flash-banner-danger">
                  {t('ui.admin_candidates.max_candidates_allowed', { count: selectedSchoolQuota.max_candidates })}
                  {' '}
                  {t('ui.admin_candidates.max_candidates_current', { count: selectedSchoolQuota.current_candidates ?? 0 })}
                  {isSuperAdmin && selectedSchoolQuota.current_candidates >= selectedSchoolQuota.max_candidates && (
                    <>
                      {' '}
                      {t('ui.admin_candidates.super_admin_quota_override')}
                    </>
                  )}
                </div>
              )}
              <CandidateForm
                schools={schools}
                canChooseSchool={isSuperAdmin}
                errors={errors}
                onSchoolChange={setSelectedSchoolId}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.password')}</label>
                  <input type="password" name="password" className="form-input-auth" required />
                  <InputError messages={errors.password} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.password_confirmation')}</label>
                  <input type="password" name="password_confirmation" className="form-input-auth" required />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_candidates.create_submit')}</button>
                <Link to={`${adminBasePath}/candidates`} className="btn-ghost">{t('ui.admin_candidates.cancel')}</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
