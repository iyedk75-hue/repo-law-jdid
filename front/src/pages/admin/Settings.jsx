import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import api from '@/lib/api';

export default function Settings() {
  const { t } = useTranslation();
  const [form, setForm] = useState({ quiz_timer_minutes: 0, quiz_timer_seconds: 0, final_exam_question_count: 30 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    api.get('/super-admin/settings')
      .then((data) => { setForm(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);
    try {
      const data = await api.patch('/super-admin/settings', form);
      setForm(data);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="admin-pro-shell">
          <div className="admin-pro-wrap">
            <AdminHero
              kicker={t('ui.settings.kicker')}
              title={t('ui.settings.title')}
              intro={t('ui.settings.subtitle')}
              className="!px-8 !py-9 sm:!py-10"
              contentClassName="gap-5"
              textClassName="space-y-2.5"
              titleClassName="text-3xl sm:text-4xl"
              introClassName="max-w-2xl text-[0.92rem]"
            />
            <div className="flex items-center justify-center py-20">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.settings.kicker')}
            title={t('ui.settings.title')}
            intro={t('ui.settings.subtitle')}
            className="!px-8 !py-9 sm:!py-10"
            contentClassName="gap-5"
            textClassName="space-y-2.5"
            titleClassName="text-3xl sm:text-4xl"
            introClassName="max-w-2xl text-[0.92rem]"
          />
          <div className="mx-auto max-w-2xl">
          <form onSubmit={handleSubmit} className="panel space-y-6">
            {/* Timer */}
            <div>
              <h3 className="text-lg font-bold text-slate-900">{t('ui.settings.timer_heading')}</h3>
              <p className="mt-1 text-sm text-slate-500">{t('ui.settings.timer_description')}</p>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700">{t('ui.settings.minutes')}</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    value={form.quiz_timer_minutes}
                    onChange={(e) => setForm({ ...form, quiz_timer_minutes: parseInt(e.target.value) || 0 })}
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-orange-500 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700">{t('ui.settings.seconds')}</label>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={form.quiz_timer_seconds}
                    onChange={(e) => setForm({ ...form, quiz_timer_seconds: parseInt(e.target.value) || 0 })}
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-orange-500 focus:ring-orange-500"
                  />
                </div>
              </div>
              {form.quiz_timer_minutes === 0 && form.quiz_timer_seconds === 0 && (
                <p className="mt-2 text-xs text-amber-600">{t('ui.settings.timer_disabled_hint')}</p>
              )}
            </div>

            {/* Final Exam Question Count */}
            <div>
              <h3 className="text-lg font-bold text-slate-900">{t('ui.settings.final_exam_heading')}</h3>
              <p className="mt-1 text-sm text-slate-500">{t('ui.settings.final_exam_description')}</p>
              <div className="mt-4">
                <label className="block text-sm font-semibold text-slate-700">{t('ui.settings.question_count')}</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={form.final_exam_question_count}
                  onChange={(e) => setForm({ ...form, final_exam_question_count: parseInt(e.target.value) || 30 })}
                  className="mt-1 block w-40 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-orange-500 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? t('ui.common.saving') : t('ui.common.save')}
              </button>
              {success && <span className="text-sm font-semibold text-emerald-600">{t('ui.common.saved')}</span>}
            </div>
          </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
