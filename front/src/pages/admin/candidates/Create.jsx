import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import CandidateForm from './CandidateForm';
import api from '@/lib/api';

const candidateCardClass = 'rounded-[32px] border border-[rgba(251,146,60,0.10)] bg-white px-6 py-7 shadow-[0_16px_38px_rgba(234,88,12,0.08)] sm:px-8 sm:py-8';
const candidateFieldClass = 'mt-2 block w-full rounded-2xl border border-[rgba(251,146,60,0.12)] bg-white px-4 py-3 text-sm text-[#431407] shadow-[0_8px_18px_rgba(234,88,12,0.05)] outline-none transition-all duration-200 placeholder:text-[#a8a29e] hover:-translate-y-0.5 hover:border-[rgba(234,88,12,0.20)] hover:shadow-[0_12px_24px_rgba(234,88,12,0.08)] focus:-translate-y-0.5 focus:border-[rgba(234,88,12,0.42)] focus:bg-white focus:shadow-[0_14px_28px_rgba(234,88,12,0.10)] focus:ring-4 focus:ring-[#fdba74]/10';
const candidateLabelClass = 'block text-sm font-medium text-[#7c2d12]';
const candidateSubmitClass = 'inline-flex w-full items-center justify-center rounded-full border border-transparent bg-gradient-to-r from-[#d97706] via-[#ea580c] to-[#f97316] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_16px_34px_rgba(217,119,6,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_38px_rgba(234,88,12,0.34)] focus:outline-none focus:ring-4 focus:ring-[#f59e0b]/20 disabled:cursor-not-allowed disabled:opacity-70';
const candidateBackButtonClass = 'inline-flex self-start items-center justify-center rounded-full border border-[rgba(15,23,42,0.08)] bg-white px-6 py-2.5 text-sm font-semibold text-slate-900 shadow-[0_10px_24px_rgba(15,23,42,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(15,23,42,0.12)] focus:outline-none focus:ring-4 focus:ring-slate-200';

export default function CandidatesCreate() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const [schools, setSchools] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);

  useEffect(() => {
    api.get(`${apiBasePath}/candidates/create`).then((data) => {
      setSchools(data.schools || []);
    }).catch((err) => {
      const flashMessage = err?.message?.startsWith('School has reached its candidate quota')
        ? t('ui.admin_candidates.quota_reached')
        : '';
      navigate(`${adminBasePath}/candidates`, flashMessage
        ? { state: { flash: { status: flashMessage } } }
        : undefined);
    });
  }, [apiBasePath, adminBasePath, navigate, t]);

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate(`${adminBasePath}/candidates`, { replace: true });
  }, [adminBasePath, navigate]);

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

  return (
    <AppLayout>
      <div className="py-10">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className={candidateCardClass}>
            <form onSubmit={handleSubmit} className="space-y-6">
              <header className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-[1.35rem] font-semibold text-[#431407]">{t('ui.admin_candidates.create_title')}</h2>
                  <p className="text-sm text-[#9a3412]">{t('ui.admin_candidates.create_desc', 'Ajoutez les informations du candidat.')}</p>
                </div>
                <button type="button" onClick={handleBack} className={`${candidateBackButtonClass} shrink-0`}>
                  {t('ui.admin_candidates.back')}
                </button>
              </header>
              {formError && <div className="flash-banner flash-banner-danger">{formError}</div>}
              <CandidateForm
                schools={schools}
                canChooseSchool={isSuperAdmin}
                isSuperAdmin={isSuperAdmin}
                errors={errors}
              />
              <div className="grid gap-4">
                <div>
                  <label className={candidateLabelClass}>{t('ui.admin_candidates.password')}</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      className={`${candidateFieldClass} pr-12`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[#c2410c] transition hover:bg-[#fff0e2] hover:text-[#9a3412]"
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    >
                      {showPassword ? (
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m3 3 18 18" />
                          <path d="M10.48 10.5a2 2 0 0 0 2.83 2.83" />
                          <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-3.22 4.31" />
                          <path d="M6.71 6.72A17.1 17.1 0 0 0 2 12s3.5 8 10 8a10.94 10.94 0 0 0 5.29-1.28" />
                        </svg>
                      ) : (
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2 12s3.64-8 10-8 10 8 10 8-3.64 8-10 8-10-8-10-8Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                  <InputError messages={errors.password} className="mt-2" />
                </div>
                <div>
                  <label className={candidateLabelClass}>{t('ui.admin_candidates.password_confirmation')}</label>
                  <div className="relative">
                    <input
                      type={showPasswordConfirmation ? 'text' : 'password'}
                      name="password_confirmation"
                      className={`${candidateFieldClass} pr-12`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasswordConfirmation((value) => !value)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[#c2410c] transition hover:bg-[#fff0e2] hover:text-[#9a3412]"
                      aria-label={showPasswordConfirmation ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    >
                      {showPasswordConfirmation ? (
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m3 3 18 18" />
                          <path d="M10.48 10.5a2 2 0 0 0 2.83 2.83" />
                          <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-3.22 4.31" />
                          <path d="M6.71 6.72A17.1 17.1 0 0 0 2 12s3.5 8 10 8a10.94 10.94 0 0 0 5.29-1.28" />
                        </svg>
                      ) : (
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M2 12s3.64-8 10-8 10 8 10 8-3.64 8-10 8-10-8-10-8Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div className="pt-2">
                <button type="submit" disabled={processing} className={candidateSubmitClass}>{t('ui.common.save')}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
