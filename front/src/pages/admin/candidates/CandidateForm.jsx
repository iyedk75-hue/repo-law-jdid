import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import InputError from '@/components/ui/InputError';
import Select from '@/components/ui/Select';

export default function CandidateForm({
  candidate = {},
  schools = [],
  canChooseSchool = true,
  errors = {},
  isEdit = false,
  onSchoolChange = null,
}) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) setPreview(URL.createObjectURL(file));
  };

  return (
    <div className="grid gap-6">
      {/* Photo */}
      <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex-shrink-0">
            <div className="flex h-36 w-36 items-center justify-center rounded-[2rem] bg-slate-200 text-3xl font-bold text-slate-500 ring-4 ring-white shadow-sm">
              {preview ? <img src={preview} className="h-full w-full rounded-[2rem] object-cover" /> : candidate.name?.charAt(0)?.toUpperCase() || '?'}
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.profile_photo')}</label>
              <p className="text-sm text-slate-600">{t('ui.admin_candidates.profile_photo_hint')}</p>
            </div>
            <input type="file" name="profile_photo" accept="image/jpeg,image/png,image/webp" className="block w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 file:mr-4 file:rounded-full file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-slate-700" onChange={handleFileChange} />
            <InputError messages={errors.profile_photo} className="mt-2" />
          </div>
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.full_name')}</label>
        <input type="text" name="name" className="form-input-auth" defaultValue={candidate.name || ''} required />
        <InputError messages={errors.name} className="mt-2" />
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.email')}</label>
        <input type="email" name="email" className="form-input-auth" defaultValue={candidate.email || ''} placeholder={t('ui.admin_candidates.email_or_phone_hint', 'Email ou téléphone requis')} />
        <InputError messages={errors.email} className="mt-2" />
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.phone')}</label>
        <input type="text" name="phone" className="form-input-auth" defaultValue={candidate.phone || ''} placeholder={t('ui.admin_candidates.email_or_phone_hint', 'Email ou téléphone requis')} />
        <InputError messages={errors.phone} className="mt-2" />
      </div>

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.gender')}</label>
        <Select
          name="gender"
          defaultValue={candidate.gender || ''}
          options={[
            { value: '', label: t('ui.admin_candidates.gender_placeholder') },
            { value: 'male', label: t('ui.admin_candidates.gender_male') },
            { value: 'female', label: t('ui.admin_candidates.gender_female') },
          ]}
        />
        <InputError messages={errors.gender} className="mt-2" />
      </div>

      {isEdit && (
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.new_password', 'Nouveau mot de passe')}</label>
          <input type="password" name="password" className="form-input-auth" autoComplete="new-password" placeholder={t('ui.admin_candidates.password_placeholder', 'Laisser vide pour ne pas changer')} />
          <InputError messages={errors.password} className="mt-2" />
        </div>
      )}

      <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_candidates.school')}</label>
        {canChooseSchool ? (
          <Select
            name="auto_school_id"
            defaultValue={candidate.auto_school_id || (schools.length === 1 ? schools[0].id : '')}
            onChange={(nextValue) => onSchoolChange?.(nextValue)}
            required
            options={
              schools.length === 0
                ? [{ value: '', label: t('ui.admin_candidates.no_school') }]
                : schools.map((s) => ({ value: s.id, label: s.name }))
            }
          />
        ) : (
          <div className="form-input-auth flex items-center bg-slate-50 text-slate-600">
            {schools[0]?.name || t('ui.admin_candidates.unassigned_school')}
            {schools[0] && <input type="hidden" name="auto_school_id" value={schools[0].id} />}
          </div>
        )}
        <InputError messages={errors.auto_school_id} className="mt-2" />
      </div>
    </div>
  );
}
