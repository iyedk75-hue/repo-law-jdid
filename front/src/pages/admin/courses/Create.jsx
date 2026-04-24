import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';import { useAuth } from '@/contexts/AuthContext';import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import Select from '@/components/ui/Select';
import api from '@/lib/api';

export default function CoursesCreate() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const navigate = useNavigate();
  const [categoryLabels, setCategoryLabels] = useState({});
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    api.get(`${apiBasePath}/courses/create`).then((data) => setCategoryLabels(data.categoryLabels || {}));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    const formData = new FormData(e.target);
    try {
      await api.post(`${apiBasePath}/courses`, formData);
      navigate(`${adminBasePath}/courses`, { state: { flash: { status: t('ui.flash.course_created') } } });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.admin_courses.kicker')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_courses.create_title')}</h2>
      </div>
      <Link to={`${adminBasePath}/courses`} className="btn-ghost">{t('ui.common.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Category */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.category')}</label>
                <Select
                  name="category"
                  required
                  options={[
                    { value: '', label: t('ui.admin_courses.select_category') },
                    ...Object.entries(categoryLabels).map(([key, label]) => ({ value: key, label })),
                  ]}
                />
                <InputError messages={errors.category} className="mt-2" />
              </div>

              {/* Titles */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.title_ar')}</label>
                  <input type="text" name="title_ar" className="form-input-auth" />
                  <InputError messages={errors.title_ar} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.title_fr')}</label>
                  <input type="text" name="title_fr" className="form-input-auth" />
                  <InputError messages={errors.title_fr} className="mt-2" />
                </div>
              </div>

              {/* Descriptions */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.description_ar')}</label>
                <textarea name="description_ar" className="form-input-auth" rows="3" />
                <InputError messages={errors.description_ar} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.description_fr')}</label>
                <textarea name="description_fr" className="form-input-auth" rows="3" />
                <InputError messages={errors.description_fr} className="mt-2" />
              </div>

              {/* Duration */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.duration')}</label>
                <input type="number" name="duration_minutes" className="form-input-auth" min="0" />
                <InputError messages={errors.duration_minutes} className="mt-2" />
              </div>

              {/* Cover image */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.cover')}</label>
                <input type="file" name="cover" accept="image/*" className="form-input-auth" />
                <InputError messages={errors.cover} className="mt-2" />
              </div>

              {/* Audio */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.audio')}</label>
                <input type="file" name="audio" accept="audio/*" className="form-input-auth" />
                <InputError messages={errors.audio} className="mt-2" />
              </div>

              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_courses.submit')}</button>
                <Link to={`${adminBasePath}/courses`} className="btn-ghost">{t('ui.common.cancel')}</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
