import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import CandidateForm from './CandidateForm';
import api from '@/lib/api';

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

  useEffect(() => {
    api.get(`${apiBasePath}/candidates/${id}/edit`).then((data) => {
      setCandidate(data.candidate);
      setSchools(data.schools || []);
    });
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    setFormError('');
    const formData = new FormData(e.target);
    try {
      await api.patch(`${apiBasePath}/candidates/${id}`, formData);
      navigate(`${adminBasePath}/candidates/${id}`, { state: { flash: { status: t('ui.flash.candidate_updated') } } });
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

  if (!candidate) return null;

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.admin_candidates.kicker')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_candidates.edit_title')}</h2>
      </div>
      <Link to={`${adminBasePath}/candidates/${id}`} className="btn-ghost">{t('ui.admin_candidates.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              {formError && <div className="flash-banner flash-banner-danger">{formError}</div>}
              <CandidateForm candidate={candidate} schools={schools} canChooseSchool={isSuperAdmin} errors={errors} isEdit />
              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_candidates.save')}</button>
                <Link to={`${adminBasePath}/candidates/${id}`} className="btn-ghost">{t('ui.admin_candidates.cancel')}</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
