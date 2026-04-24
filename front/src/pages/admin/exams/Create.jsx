import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import Select from '@/components/ui/Select';
import api from '@/lib/api';

export default function ExamsCreate() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState([]);
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    api.get(`${apiBasePath}/exams/create`).then((data) => setCandidates(data.candidates || []));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    const formData = Object.fromEntries(new FormData(e.target));
    try {
      await api.post(`${apiBasePath}/exams`, formData);
      navigate(`${adminBasePath}/exams`, { state: { flash: { status: t('ui.flash.exam_created') } } });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.nav.exams')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_exams.create_title')}</h2>
      </div>
      <Link to={`${adminBasePath}/exams`} className="btn-ghost">{t('ui.common.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_exams.candidate')}</label>
                <Select
                  name="user_id"
                  required
                  options={[
                    { value: '', label: t('ui.admin_exams.select_candidate') },
                    ...candidates.map((candidate) => ({
                      value: candidate.id,
                      label: `${candidate.name}${candidate.has_scheduled ? ` - ${t('ui.admin_exams.already_scheduled')}` : ''}`,
                    })),
                  ]}
                />
                <InputError messages={errors.user_id} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_exams.exam_date')}</label>
                <input type="date" name="exam_date" className="form-input-auth" required />
                <InputError messages={errors.exam_date} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_exams.notes')}</label>
                <textarea name="note" className="form-input-auth" rows="3" />
                <InputError messages={errors.note} className="mt-2" />
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_exams.submit')}</button>
                <Link to={`${adminBasePath}/exams`} className="btn-ghost">{t('ui.common.cancel')}</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
