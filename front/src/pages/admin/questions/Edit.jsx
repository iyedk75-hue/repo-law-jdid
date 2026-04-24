import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import Select from '@/components/ui/Select';
import api from '@/lib/api';

export default function QuestionsEdit() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [question, setQuestion] = useState(null);
  const [options, setOptions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);
  const [removeAudio, setRemoveAudio] = useState(false);
  const audioPreviewRef = useRef(null);

  useEffect(() => {
    api.get(`${apiBasePath}/questions/categories`).then((data) => setCategories(data.categories || []));
    api.get(`${apiBasePath}/questions/${id}/edit`).then((data) => {
      setQuestion(data.question);
      setOptions(data.question?.options || []);
    });
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    const formData = new FormData(e.target);
    formData.set('options', JSON.stringify(options));
    if (removeAudio) formData.set('remove_audio', '1');
    try {
      await api.patch(`${apiBasePath}/questions/${id}`, formData);
      navigate(`${adminBasePath}/questions`, { state: { flash: { status: t('ui.flash.question_updated') } } });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  if (!question) return null;

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.nav.questions')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_questions.edit_title')}</h2>
      </div>
      <Link to={`${adminBasePath}/questions`} className="btn-ghost">{t('ui.common.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.question_text')}</label>
                <textarea name="question_text" className="form-input-auth" rows="3" defaultValue={question.question_text} required />
                <InputError messages={errors.question_text} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.chapter')}</label>
                <Select
                  name="category"
                  defaultValue={question.category || ''}
                  required
                  options={[
                    { value: '', label: t('ui.admin_questions.select_chapter') },
                    ...categories.map((c) => ({ value: c.key, label: c.label })),
                  ]}
                />
                <InputError messages={errors.category} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.image')}</label>
                <input type="file" name="image" className="block w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm" accept="image/*" />
                {question.image_url && <img src={question.image_url} className="mt-2 h-20 rounded-xl border border-slate-200 object-cover" />}
                <InputError messages={errors.image} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.audio')}</label>
                <input type="file" name="audio" className="block w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm" accept="audio/*" />
                {question.audio_url && !removeAudio && (
                  <div className="mt-2 flex items-center gap-3">
                    <audio ref={audioPreviewRef} src={question.audio_url} controls className="h-10" />
                    <button type="button" className="text-sm text-red-600 hover:underline" onClick={() => setRemoveAudio(true)}>{t('ui.common.delete')}</button>
                  </div>
                )}
                {removeAudio && (
                  <p className="mt-2 text-sm text-amber-600">{t('ui.admin_questions.audio_will_be_removed')}<button type="button" className="ml-2 text-blue-600 hover:underline" onClick={() => setRemoveAudio(false)}>{t('ui.common.cancel')}</button></p>
                )}
                <InputError messages={errors.audio} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.correct_answer')}</label>
                <Select
                  name="correct_answer"
                  defaultValue={question.correct_answer}
                  required
                  options={options.map((o) => ({ value: o.option_id, label: o.option_id }))}
                />
                <InputError messages={errors.correct_answer} className="mt-2" />
              </div>
              <div className="space-y-3">
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.options')}</label>
                {options.map((opt, idx) => (
                  <div key={opt.option_id} className="flex items-center gap-3">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-orange-50 text-xs font-bold text-orange-600">{opt.option_id}</span>
                    <input type="text" className="form-input-auth flex-1" value={opt.text} onChange={(e) => { const next = [...options]; next[idx].text = e.target.value; setOptions(next); }} required />
                  </div>
                ))}
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.response_time')}</label>
                <div className="flex items-center gap-2">
                  <input type="number" name="response_time_seconds" className="form-input-auth w-32" min="0" max="300" defaultValue={question.response_time_seconds || ''} />
                  <span className="text-sm text-slate-500">{t('ui.admin_questions.seconds')}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{t('ui.admin_questions.response_time_hint')}</p>
                <InputError messages={errors.response_time_seconds} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.explanation')}</label>
                <textarea name="explanation" className="form-input-auth" rows="3" defaultValue={question.explanation || ''} />
                <InputError messages={errors.explanation} className="mt-2" />
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_questions.submit')}</button>
                <Link to={`${adminBasePath}/questions`} className="btn-ghost">{t('ui.common.cancel')}</Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
