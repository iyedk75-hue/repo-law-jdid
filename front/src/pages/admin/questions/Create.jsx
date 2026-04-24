import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import Select from '@/components/ui/Select';
import api from '@/lib/api';

export default function QuestionsCreate() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedChapter = searchParams.get('chapter') ?? '';
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);
  const [categories, setCategories] = useState([]);
  const [options, setOptions] = useState([
    { option_id: 'A', text: '' },
    { option_id: 'B', text: '' },
    { option_id: 'C', text: '' },
  ]);

  useEffect(() => {
    api.get(`${apiBasePath}/questions/categories`).then((data) => {
      setCategories(data.categories || []);
    }).catch(() => {});
  }, [apiBasePath]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    const formData = new FormData(e.target);
    formData.set('options', JSON.stringify(options));
    try {
      await api.post(`${apiBasePath}/questions`, formData);
      navigate(`${adminBasePath}/questions`, { state: { flash: { status: t('ui.flash.question_created') } } });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.nav.questions')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_questions.create_title')}</h2>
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
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.chapter')}</label>
                <Select
                  name="category"
                  defaultValue={preselectedChapter}
                  required
                  options={[
                    { value: '', label: t('ui.admin_questions.select_chapter') },
                    ...categories.map((cat) => ({ value: cat.key, label: cat.label })),
                  ]}
                />
                <InputError messages={errors.category} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.question_text')}</label>
                <textarea name="question_text" className="form-input-auth" rows="3" required />
                <InputError messages={errors.question_text} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.image')}</label>
                <input type="file" name="image" className="block w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm" accept="image/*" />
                <InputError messages={errors.image} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.audio')}</label>
                <input type="file" name="audio" className="block w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm" accept="audio/*" />
                <InputError messages={errors.audio} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.response_time')}</label>
                <div className="flex items-center gap-2">
                  <input type="number" name="response_time_seconds" min="0" max="300" className="form-input-auth w-32" placeholder="0" />
                  <span className="text-sm text-slate-500">{t('ui.admin_questions.seconds')}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{t('ui.admin_questions.response_time_hint')}</p>
                <InputError messages={errors.response_time_seconds} className="mt-2" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.correct_answer')}</label>
                <Select
                  name="correct_answer"
                  required
                  defaultValue={options[0]?.option_id || ''}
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
                <button type="button" className="btn-ghost" onClick={() => setOptions([...options, { option_id: String.fromCharCode(65 + options.length), text: '' }])}>+ {t('ui.admin_questions.add_option')}</button>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_questions.explanation')}</label>
                <textarea name="explanation" className="form-input-auth" rows="3" />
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
