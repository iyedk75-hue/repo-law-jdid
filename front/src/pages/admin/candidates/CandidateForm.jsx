import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import InputError from '@/components/ui/InputError';
import Select from '@/components/ui/Select';

const candidateFieldClass = 'mt-2 block w-full rounded-2xl border border-[rgba(251,146,60,0.12)] bg-white px-4 py-3 text-sm text-[#431407] shadow-[0_8px_18px_rgba(234,88,12,0.05)] outline-none transition-all duration-200 placeholder:text-[#a8a29e] hover:-translate-y-0.5 hover:border-[rgba(234,88,12,0.20)] hover:shadow-[0_12px_24px_rgba(234,88,12,0.08)] focus:-translate-y-0.5 focus:border-[rgba(234,88,12,0.42)] focus:bg-white focus:shadow-[0_14px_28px_rgba(234,88,12,0.10)] focus:ring-4 focus:ring-[#fdba74]/10';
const candidateLabelClass = 'block text-sm font-medium text-[#7c2d12]';

export default function CandidateForm({
  candidate = {},
  schools = [],
  canChooseSchool = true,
  errors = {},
  isEdit = false,
  isSuperAdmin = false,
  onSchoolChange = null,
}) {
  const { t } = useTranslation();
  const [preview, setPreview] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const photoRef = useRef(null);
  const currentAvatar = removePhoto ? '' : (preview || candidate.profile_avatar_url || '');
  const avatarInitial = candidate.name?.charAt(0)?.toUpperCase() || '?';

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setRemovePhoto(false);
    setPreview(file ? URL.createObjectURL(file) : null);
  };

  return (
    <div className="grid gap-5">
      <div className="flex flex-col items-center gap-3 rounded-[28px] border border-[rgba(251,146,60,0.14)] bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.22),rgba(255,237,213,0.52)_30%,rgba(255,247,237,0.94)_58%,rgba(255,255,255,0.98)_100%)] px-5 py-6 text-center shadow-[0_18px_42px_rgba(234,88,12,0.08)] ring-1 ring-[rgba(251,146,60,0.09)]">
        <div className="relative">
          {currentAvatar ? (
            <img
              src={currentAvatar}
              alt={candidate.name || t('ui.admin_candidates.profile_photo')}
              className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-[0_14px_30px_rgba(217,119,6,0.18)] ring-1 ring-[#f7c99c]"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#fbd38d] via-[#f59e0b] to-[#ea580c] text-2xl font-bold text-white shadow-[0_14px_30px_rgba(217,119,6,0.28)]">
              {avatarInitial}
            </div>
          )}
          <button
            type="button"
            onClick={() => photoRef.current?.click()}
            className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-r from-[#d97706] via-[#ea580c] to-[#f97316] text-white shadow-[0_12px_24px_rgba(217,119,6,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_28px_rgba(234,88,12,0.34)]"
            aria-label={t('ui.admin_candidates.profile_photo')}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#7c2d12]">{t('ui.admin_candidates.profile_photo')}</p>
          <p className="text-xs text-[#9a3412]">{t('ui.admin_candidates.profile_photo_hint')}</p>
        </div>
        <input
          ref={photoRef}
          type="file"
          name="profile_photo"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
        {isEdit && candidate.profile_avatar_url && (
          <label className="group inline-flex cursor-pointer items-center gap-3 rounded-full border border-[rgba(251,146,60,0.16)] bg-white/90 px-4 py-2 text-sm font-medium text-[#7c2d12] shadow-[0_10px_24px_rgba(234,88,12,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[rgba(234,88,12,0.24)] hover:bg-[#fff7ed] hover:shadow-[0_14px_28px_rgba(234,88,12,0.10)]">
            <input
              type="checkbox"
              name="remove_profile_photo"
              value="1"
              className="peer sr-only"
              checked={removePhoto}
              onChange={(e) => {
                setRemovePhoto(e.target.checked);
                if (photoRef.current) {
                  photoRef.current.value = '';
                }
                if (e.target.checked) {
                  setPreview(null);
                }
              }}
            />
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[rgba(251,146,60,0.20)] bg-[#fff7ed] text-[#ea580c] transition-all duration-200 peer-checked:border-transparent peer-checked:bg-gradient-to-r peer-checked:from-[#d97706] peer-checked:via-[#ea580c] peer-checked:to-[#f97316] peer-checked:text-white">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 5 5 9-9" />
              </svg>
            </span>
            <span className="transition-colors duration-200 peer-checked:text-[#9a3412]">{t('ui.profile.remove_photo', 'Supprimer la photo actuelle')}</span>
          </label>
        )}
        <InputError messages={errors.profile_photo} className="mt-1" />
      </div>

      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.full_name')}</label>
        <input type="text" name="name" className={candidateFieldClass} defaultValue={candidate.name || ''} required />
        <InputError messages={errors.name} className="mt-2" />
      </div>

      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.email')}</label>
        <input type="email" name="email" className={candidateFieldClass} defaultValue={candidate.email || ''} placeholder={t('ui.admin_candidates.email_or_phone_hint', 'Email ou tÃ©lÃ©phone requis')} />
        <InputError messages={errors.email} className="mt-2" />
      </div>

      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.phone')}</label>
        <input type="text" name="phone" className={candidateFieldClass} defaultValue={candidate.phone || ''} placeholder={t('ui.admin_candidates.email_or_phone_hint', 'Email ou tÃ©lÃ©phone requis')} />
        <InputError messages={errors.phone} className="mt-2" />
      </div>

      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.gender')}</label>
        <Select
          name="gender"
          className="profile-select-field mt-2"
          defaultValue={candidate.gender || ''}
          options={[
            { value: '', label: t('ui.admin_candidates.gender_placeholder') },
            { value: 'male', label: t('ui.admin_candidates.gender_male') },
            { value: 'female', label: t('ui.admin_candidates.gender_female') },
          ]}
        />
        <InputError messages={errors.gender} className="mt-2" />
      </div>

      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.account_type')}</label>
        <Select
          name="account_type"
          className="profile-select-field mt-2"
          defaultValue={candidate.account_type || 'code'}
          options={[
            { value: 'code', label: t('ui.admin_candidates.type_code') },
            { value: 'conduite', label: t('ui.admin_candidates.type_conduite') },
          ]}
        />
        {!isSuperAdmin && (
          <p className="mt-1 text-xs text-[#9a3412]">{t('ui.admin_candidates.type_request_hint')}</p>
        )}
        {candidate.pending_account_type && (
          <p className="mt-1 text-xs font-semibold text-amber-700">
            {t('ui.admin_candidates.type_pending', { type: t(`ui.admin_candidates.type_${candidate.pending_account_type}`) })}
          </p>
        )}
        <InputError messages={errors.account_type} className="mt-2" />
      </div>

      {isEdit && (
        <div>
          <label className={candidateLabelClass}>{t('ui.admin_candidates.new_password', 'Nouveau mot de passe')}</label>
          <div className="relative">
            <input
              type={showNewPassword ? 'text' : 'password'}
              name="password"
              className={`${candidateFieldClass} pr-12`}
              autoComplete="new-password"
              placeholder={t('ui.admin_candidates.password_placeholder', 'Laisser vide pour ne pas changer')}
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[#c2410c] transition hover:bg-[#fff0e2] hover:text-[#9a3412]"
              aria-label={showNewPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            >
              {showNewPassword ? (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 3 18 18" />
                  <path d="M10.48 10.5a2 2 0 0 0 2.83 2.83" />
                  <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-3.22 4.31" />
                  <path d="M6.71 6.72A17.1 17.1 0 0 0 2 12s3.5 8 10 8a10.94 10.94 0 0 0 5.29-1.28" />
                </svg>
              ) : (
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 12s3.64-8 10-8 10 8 10 8-3.64 8-10 8-10-8-10-8Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
          <InputError messages={errors.password} className="mt-2" />
        </div>
      )}

      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.school')}</label>
        {canChooseSchool ? (
          <Select
            name="auto_school_id"
            className="profile-select-field mt-2"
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
          <div className={`${candidateFieldClass} flex items-center bg-white text-[#7c2d12]`}>
            {schools[0]?.name || t('ui.admin_candidates.unassigned_school')}
            {schools[0] && <input type="hidden" name="auto_school_id" value={schools[0].id} />}
          </div>
        )}
        <InputError messages={errors.auto_school_id} className="mt-2" />
      </div>
    </div>
  );
}
