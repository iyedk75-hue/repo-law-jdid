import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import api from '@/lib/api';

export default function AutoSchoolsEdit() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [school, setSchool] = useState(null);
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    api.get(`${apiBasePath}/auto-schools/${id}/edit`).then((data) => setSchool(data.autoSchool ?? data));
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    const formData = new FormData(e.target);
    try {
      await api.put(`${apiBasePath}/auto-schools/${id}`, formData);
      navigate(`${adminBasePath}/auto-schools`, { state: { flash: { status: t('ui.flash.school_updated') } } });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  if (!school) return <AppLayout><div className="flex items-center justify-center py-20"><div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" /></div></AppLayout>;

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.nav.auto_schools')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_auto_schools.edit_title')}</h2>
      </div>
      <Link to={`${adminBasePath}/auto-schools`} className="btn-ghost">{t('ui.common.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              <fieldset className="space-y-6">
                <legend className="text-sm font-bold uppercase tracking-widest text-slate-500">{t('ui.admin_auto_schools.school_info')}</legend>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.name')}</label>
                  <input type="text" name="name" defaultValue={school.name} className="form-input-auth" required />
                  <InputError messages={errors.name} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.address')}</label>
                  <input type="text" name="address" defaultValue={school.address} className="form-input-auth" />
                  <InputError messages={errors.address} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.city')}</label>
                  <input type="text" name="city" defaultValue={school.city || ''} className="form-input-auth" />
                  <InputError messages={errors.city} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.whatsapp')} <span className="text-red-500">*</span></label>
                  <input type="text" name="phone" defaultValue={school.phone} className="form-input-auth" required placeholder="+216 70 123 456" />
                  <p className="mt-1.5 text-xs text-slate-500">{t('ui.admin_auto_schools.whatsapp_hint')}</p>
                  <InputError messages={errors.phone} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.max_candidates')}</label>
                  <input type="number" name="max_candidates" defaultValue={school.max_candidates ?? 0} className="form-input-auth" placeholder={t('ui.admin_auto_schools.max_candidates_placeholder')} min="0" />
                  <InputError messages={errors.max_candidates} className="mt-2" />
                </div>
              </fieldset>

              <fieldset className="space-y-6 border-t border-slate-200 pt-6">
                <legend className="text-sm font-bold uppercase tracking-widest text-slate-500">{t('ui.admin_auto_schools.admin_account')}</legend>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.admin_name')}</label>
                  <input type="text" name="admin_name" defaultValue={school.admin_name || ''} className="form-input-auth" />
                  <InputError messages={errors.admin_name} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.admin_email')}</label>
                  <input type="email" name="admin_email" defaultValue={school.admin_email || ''} className="form-input-auth" />
                  <InputError messages={errors.admin_email} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.admin_phone')}</label>
                  <input type="text" name="admin_phone" defaultValue={school.admin_phone || ''} className="form-input-auth" />
                  <InputError messages={errors.admin_phone} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_auto_schools.admin_password')}</label>
                  <input type="password" name="admin_password" className="form-input-auth" placeholder={t('ui.admin_auto_schools.admin_password_hint')} />
                  <InputError messages={errors.admin_password} className="mt-2" />
                </div>
              </fieldset>

              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_auto_schools.submit')}</button>
                <Link to={`${adminBasePath}/auto-schools`} className="btn-ghost">{t('ui.common.cancel')}</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
