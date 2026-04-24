import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import Select from '@/components/ui/Select';
import api from '@/lib/api';

export default function CoursesEdit() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [resources, setResources] = useState([]);
  const [categoryLabels, setCategoryLabels] = useState({});
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);
  const [flash, setFlash] = useState(null);
  const [resourceProcessing, setResourceProcessing] = useState(false);

  useEffect(() => {
    api.get(`${apiBasePath}/courses/${id}/edit`).then((data) => {
      setCourse(data.course);
      setResources(data.resources || []);
      setCategoryLabels(data.categoryLabels || {});
    });
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    const formData = new FormData(e.target);
    try {
      await api.patch(`${apiBasePath}/courses/${id}`, formData);
      navigate(`${adminBasePath}/courses`, { state: { flash: { status: t('ui.flash.course_updated') } } });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    setResourceProcessing(true);
    setFlash(null);
    const formData = new FormData(e.target);
    try {
      const res = await api.post(`${apiBasePath}/courses/${id}/resources`, formData);
      setResources((prev) => [...prev, res]);
      setFlash({ status: t('ui.flash.resource_added') });
      e.target.reset();
    } catch (err) {
      const msg = err.message || t('ui.flash.resource_error', 'Upload failed');
      setFlash({ error: msg });
    } finally {
      setResourceProcessing(false);
    }
  };

  const handleDeleteResource = async (resourceId) => {
    if (!window.confirm(t('ui.common.delete_confirm'))) return;
    await api.delete(`${apiBasePath}/courses/${id}/resources/${resourceId}`);
    setResources((prev) => prev.filter((r) => r.id !== resourceId));
    setFlash({ status: t('ui.flash.resource_deleted') });
  };

  if (!course) return null;

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.admin_courses.kicker')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_courses.edit_title')}</h2>
      </div>
      <Link to={`${adminBasePath}/courses`} className="btn-ghost">{t('ui.common.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header} flash={flash}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl space-y-8 px-4 sm:px-6 lg:px-8">
          {/* Course edit form */}
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Category */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.category')}</label>
                <Select
                  name="category"
                  defaultValue={course.category}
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
                  <input type="text" name="title_ar" className="form-input-auth" defaultValue={course.title_ar || ''} />
                  <InputError messages={errors.title_ar} className="mt-2" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.title_fr')}</label>
                  <input type="text" name="title_fr" className="form-input-auth" defaultValue={course.title_fr || ''} />
                  <InputError messages={errors.title_fr} className="mt-2" />
                </div>
              </div>

              {/* Descriptions */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.description_ar')}</label>
                <textarea name="description_ar" className="form-input-auth" rows="3" defaultValue={course.description_ar || ''} />
                <InputError messages={errors.description_ar} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.description_fr')}</label>
                <textarea name="description_fr" className="form-input-auth" rows="3" defaultValue={course.description_fr || ''} />
                <InputError messages={errors.description_fr} className="mt-2" />
              </div>

              {/* Duration */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.duration')}</label>
                <input type="number" name="duration_minutes" className="form-input-auth" min="0" defaultValue={course.duration_minutes || ''} />
                <InputError messages={errors.duration_minutes} className="mt-2" />
              </div>

              {/* Cover image */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.cover')}</label>
                {course.cover_url && <img src={course.cover_url} alt="" className="mb-2 h-20 w-20 rounded-xl object-cover" />}
                <input type="file" name="cover" accept="image/*" className="form-input-auth" />
                <InputError messages={errors.cover} className="mt-2" />
              </div>

              {/* Audio */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_courses.audio')}</label>
                {course.audio_path && (
                  <audio controls className="mb-2 w-full" preload="metadata">
                    <source src={course.audio_path} />
                  </audio>
                )}
                <input type="file" name="audio" accept="audio/*" className="form-input-auth" />
                <InputError messages={errors.audio} className="mt-2" />
              </div>

              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_courses.submit')}</button>
                <Link to={`${adminBasePath}/courses`} className="btn-ghost">{t('ui.common.cancel')}</Link>
              </div>
            </form>
          </div>

          {/* Resources section */}
          <div className="panel">
            <h3 className="mb-4 text-lg font-bold text-slate-900">{t('ui.admin_courses.resources_title')}</h3>

            {resources.length > 0 && (
              <div className="mb-6 space-y-3">
                {resources.map((r) => (
                  <div key={r.id} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{r.title}</p>
                        <p className="text-xs text-slate-500">{r.resource_type} {r.file_mime && `• ${r.file_mime}`}</p>
                      </div>
                      <button onClick={() => handleDeleteResource(r.id)} className="btn-danger text-xs">{t('ui.common.delete')}</button>
                    </div>
                    {r.file_path && r.resource_type === 'video' && (
                      <video controls className="mt-3 w-full rounded-lg" preload="metadata">
                        <source src={r.file_path} type={r.file_mime || 'video/mp4'} />
                      </video>
                    )}
                    {r.file_path && r.resource_type === 'audio' && (
                      <audio controls className="mt-3 w-full" preload="metadata">
                        <source src={r.file_path} type={r.file_mime || 'audio/mpeg'} />
                      </audio>
                    )}
                    {r.file_path && r.resource_type === 'pdf' && (
                      <a href={r.file_path} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium text-sky-600 hover:underline">
                        {t('ui.admin_courses.view_pdf', 'Voir le PDF')}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddResource} className="space-y-4 rounded-xl border border-dashed border-slate-300 p-4">
              <p className="text-sm font-semibold text-slate-700">{t('ui.admin_courses.add_resource')}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">{t('ui.admin_courses.resource_title')}</label>
                  <input type="text" name="title" className="form-input-auth" required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">{t('ui.admin_courses.resource_type')}</label>
                  <Select
                    name="resource_type"
                    options={[
                      { value: 'pdf', label: 'PDF' },
                      { value: 'video', label: t('ui.admin_courses.type_video') },
                      { value: 'audio', label: t('ui.admin_courses.type_audio') },
                    ]}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">{t('ui.admin_courses.resource_file')}</label>
                <input type="file" name="file" className="form-input-auth" />
              </div>
              <button type="submit" disabled={resourceProcessing} className="btn-neutral">
                {t('ui.admin_courses.add_resource_submit')}
              </button>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
