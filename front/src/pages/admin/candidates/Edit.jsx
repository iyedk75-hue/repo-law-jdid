import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import CandidateForm from './CandidateForm';
import ConfirmPopup from '@/components/ui/ConfirmPopup';
import api from '@/lib/api';

const candidateCardClass = 'rounded-[32px] border border-[rgba(251,146,60,0.10)] bg-white px-6 py-7 shadow-[0_16px_38px_rgba(234,88,12,0.08)] sm:px-8 sm:py-8';
const candidateSubmitClass = 'inline-flex w-full items-center justify-center rounded-full border border-transparent bg-gradient-to-r from-[#d97706] via-[#ea580c] to-[#f97316] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_16px_34px_rgba(217,119,6,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_38px_rgba(234,88,12,0.34)] focus:outline-none focus:ring-4 focus:ring-[#f59e0b]/20 disabled:cursor-not-allowed disabled:opacity-70';
const candidateBackButtonClass = 'inline-flex self-start items-center justify-center rounded-full border border-[rgba(15,23,42,0.08)] bg-white px-6 py-2.5 text-sm font-semibold text-slate-900 shadow-[0_10px_24px_rgba(15,23,42,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(15,23,42,0.12)] focus:outline-none focus:ring-4 focus:ring-slate-200';

export default function CandidatesEdit() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath, isSuperAdmin } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [candidate, setCandidate] = useState(null);
  const [schools, setSchools] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [overrideForm, setOverrideForm] = useState(null);

  useEffect(() => {
    api.get(`${apiBasePath}/candidates/${id}/edit`).then((data) => {
      setCandidate(data.candidate);
      setSchools(data.schools || []);
    });
  }, [id]);

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate(`${adminBasePath}/candidates/${id}`, { replace: true });
  }, [adminBasePath, id, navigate]);

  const saveCandidate = async (formData) => {
    setProcessing(true);
    setErrors({});
    setFormError('');
    try {
      await api.patch(`${apiBasePath}/candidates/${id}`, formData);
      navigate(`${adminBasePath}/candidates`, { state: { flash: { status: t('ui.flash.candidate_updated') } } });
    } catch (err) {
      if (err.status === 403 && err.message === 'cannot_revert_type') {
        setFormError(t('ui.admin_candidates.cannot_revert_type'));
      } else if (Object.keys(err.errors || {}).length > 0) {
        setErrors(err.errors);
      } else if (err.message) {
        setErrors({ auto_school_id: [err.message] });
        setFormError(err.message);
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    // Soft gate: promoting to conduite without a passed exam on record needs a confirm.
    const nextType = formData.get('account_type');
    if (nextType === 'conduite' && candidate.account_type === 'code' && !candidate.has_passed_exam) {
      setOverrideForm(formData);
      return;
    }
    saveCandidate(formData);
  };

  if (!candidate) return null;

  return (
    <AppLayout>
      <div className="py-10">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className={candidateCardClass}>
            <form onSubmit={handleSubmit} className="space-y-6">
              <header className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-[1.35rem] font-semibold text-[#431407]">{t('ui.admin_candidates.edit_title')}</h2>
                  <p className="text-sm text-[#9a3412]">{t('ui.admin_candidates.edit_desc', 'Mettez a jour les informations du candidat.')}</p>
                </div>
                <button type="button" onClick={handleBack} className={`${candidateBackButtonClass} shrink-0`}>
                  {t('ui.admin_candidates.back')}
                </button>
              </header>
              {formError && <div className="flash-banner flash-banner-danger">{formError}</div>}
              <CandidateForm candidate={candidate} schools={schools} canChooseSchool={isSuperAdmin} isSuperAdmin={isSuperAdmin} errors={errors} isEdit />
              <div className="pt-2">
                <button type="submit" disabled={processing} className={candidateSubmitClass}>{t('ui.admin_candidates.save')}</button>
              </div>
            </form>
          </div>
        </div>
      </div>
      <ConfirmPopup
        show={!!overrideForm}
        title={t('ui.admin_candidates.type_override_title')}
        message={t('ui.admin_candidates.type_override_confirm')}
        confirmLabel={t('ui.admin_candidates.type_override_confirm_cta')}
        onCancel={() => setOverrideForm(null)}
        onConfirm={() => { const f = overrideForm; setOverrideForm(null); saveCandidate(f); }}
      />
    </AppLayout>
  );
}
