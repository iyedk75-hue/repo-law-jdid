import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Snackbar } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import Select from '@/components/ui/Select';
import api from '@/lib/api';

const profileCardClass = 'rounded-[32px] border border-[rgba(251,146,60,0.10)] bg-white px-6 py-7 shadow-[0_16px_38px_rgba(234,88,12,0.08)] sm:px-8 sm:py-8';
const profileFieldClass = 'mt-2 block w-full rounded-2xl border border-[rgba(251,146,60,0.12)] bg-white px-4 py-3 text-sm text-[#431407] shadow-[0_8px_18px_rgba(234,88,12,0.05)] outline-none transition-all duration-200 placeholder:text-[#a8a29e] hover:-translate-y-0.5 hover:border-[rgba(234,88,12,0.20)] hover:shadow-[0_12px_24px_rgba(234,88,12,0.08)] focus:-translate-y-0.5 focus:border-[rgba(234,88,12,0.42)] focus:bg-white focus:shadow-[0_14px_28px_rgba(234,88,12,0.10)] focus:ring-4 focus:ring-[#fdba74]/10';
const profileThemeButtonClass = 'inline-flex items-center justify-center rounded-full border border-transparent bg-gradient-to-r from-[#d97706] via-[#ea580c] to-[#f97316] text-white shadow-[0_16px_34px_rgba(217,119,6,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_38px_rgba(234,88,12,0.34)] focus:outline-none focus:ring-4 focus:ring-[#f59e0b]/20 disabled:cursor-not-allowed disabled:opacity-70';
const profileSubmitClass = `${profileThemeButtonClass} w-full px-6 py-3.5 text-sm font-semibold`;
const profileBackButtonClass = 'inline-flex self-start items-center justify-center rounded-full border border-[rgba(15,23,42,0.08)] bg-white px-7 py-3 text-base font-semibold text-slate-900 shadow-[0_10px_24px_rgba(15,23,42,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(15,23,42,0.12)] focus:outline-none focus:ring-4 focus:ring-slate-200';
const profileLabelClass = 'block text-sm font-medium text-[#7c2d12]';

function getFirstErrorMessage(errors) {
  if (!errors) return '';

  for (const value of Object.values(errors)) {
    if (Array.isArray(value) && value[0]) return value[0];
    if (typeof value === 'string' && value) return value;
  }

  return '';
}

function PasswordField({ label, name, autoComplete, visible, onToggle }) {
  return (
    <div>
      <label className={profileLabelClass}>{label}</label>
      <div className="relative">
        <input
          type={visible ? 'text' : 'password'}
          name={name}
          className={`${profileFieldClass} pr-12`}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[#c2410c] transition hover:bg-[#fff0e2] hover:text-[#9a3412]"
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        >
          {visible ? (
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
    </div>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isSchoolAdmin, isSuperAdmin } = useAuth();
  const [successSource, setSuccessSource] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, severity: 'success', message: '' });
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const profileResetRef = useRef(null);
  const passwordResetRef = useRef(null);
  const pendingSaveActionRef = useRef(null);
  const [initialProfile, setInitialProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    gender: user?.gender || '',
    profile_avatar_url: user?.profile_avatar_url || '',
  });

  useEffect(() => {
    setInitialProfile({
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      gender: user?.gender || '',
      profile_avatar_url: user?.profile_avatar_url || '',
    });
  }, [user]);

  const showSnackbar = useCallback((message, severity = 'success') => {
    if (!message) return;
    setSnackbar({ open: true, severity, message });
  }, []);

  const handleProfileSuccess = (message) => {
    setSuccessSource('profile');
    showSnackbar(message, 'success');
  };

  const handlePasswordSuccess = (message) => {
    setSuccessSource('password');
    showSnackbar(message, 'success');
  };

  const handleSnackbarClose = (_, reason) => {
    if (reason === 'clickaway') return;

    if (snackbar.severity === 'success' && successSource === 'profile') {
      profileResetRef.current?.();
    }
    if (snackbar.severity === 'success' && successSource === 'password') {
      passwordResetRef.current?.();
    }
    setSuccessSource(null);
    setSnackbar((prev) => ({ ...prev, open: false, message: '' }));
  };

  const handleSaveRequest = (action) => {
    pendingSaveActionRef.current = action;
    setConfirmSaveOpen(true);
  };

  const handleSaveCancel = () => {
    pendingSaveActionRef.current = null;
    setConfirmSaveOpen(false);
  };

  const handleSaveConfirm = () => {
    const action = pendingSaveActionRef.current;
    pendingSaveActionRef.current = null;
    setConfirmSaveOpen(false);
    action?.();
  };

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    if (isSuperAdmin) {
      navigate('/super-admin/dashboard', { replace: true });
      return;
    }

    if (isSchoolAdmin) {
      navigate('/admin/dashboard', { replace: true });
      return;
    }

    navigate('/dashboard', { replace: true });
  }, [isSchoolAdmin, isSuperAdmin, navigate]);

  return (
    <AppLayout>
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          onClose={handleSnackbarClose}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
      <div className="py-10">
        <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
          <UpdateProfileForm
            user={user}
            initialProfile={initialProfile}
            onBack={handleBack}
            onSuccess={handleProfileSuccess}
            onError={(message) => showSnackbar(message, 'error')}
            onWarning={(message) => showSnackbar(message, 'warning')}
            onRequestSave={handleSaveRequest}
            onRegisterReset={(resetFn) => {
              profileResetRef.current = resetFn;
            }}
          />
          <UpdatePasswordForm
            onSuccess={handlePasswordSuccess}
            onError={(message) => showSnackbar(message, 'error')}
            onWarning={(message) => showSnackbar(message, 'warning')}
            onRequestSave={handleSaveRequest}
            onRegisterReset={(resetFn) => {
              passwordResetRef.current = resetFn;
            }}
          />
        </div>
      </div>
      <SavePopup
        show={confirmSaveOpen}
        mode="confirm"
        title={t('ui.profile.save_confirm_title', 'Confirm save')}
        message={t('ui.profile.save_confirm_body', 'Do you want to save these changes?')}
        onClose={handleSaveCancel}
        onConfirm={handleSaveConfirm}
      />
    </AppLayout>
  );
}

function SavePopup({ show, mode = 'success', title, message, onClose, onConfirm }) {
  const { t } = useTranslation();

  useEffect(() => {
    if (show) {
      document.body.classList.add('overflow-hidden');
      document.documentElement.classList.add('overflow-hidden');
      return () => {
        document.body.classList.remove('overflow-hidden');
        document.documentElement.classList.remove('overflow-hidden');
      };
    }
  }, [show]);

  if (!show) return null;

  const isConfirmMode = mode === 'confirm';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md animate-[slideUp_0.3s_ease-out] rounded-3xl bg-[linear-gradient(180deg,rgba(255,255,255,0.99),rgba(255,247,237,0.95))] p-6 shadow-2xl ring-1 ring-[rgba(251,146,60,0.18)]">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#c2410c] transition hover:bg-[#fff0e2] hover:text-[#9a3412]"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
        {!isConfirmMode && (
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff0e2] text-[#ea580c]">
            <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
        )}
        <div className="mt-4 text-center">
          {title ? <h3 className="text-lg font-bold text-[#431407]">{title}</h3> : null}
          <p className={title ? 'mt-2 text-sm text-[#7c2d12]' : 'text-lg font-bold text-[#431407]'}>{message}</p>
        </div>
        {isConfirmMode ? (
          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-[rgba(251,146,60,0.22)] bg-white px-4 py-2.5 text-sm font-semibold text-[#7c2d12] transition hover:bg-[#fff7ed]"
            >
              {t('ui.common.cancel')}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`${profileThemeButtonClass} px-4 py-2.5 text-sm font-semibold`}
            >
              {t('ui.common.confirm')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className={`${profileThemeButtonClass} mt-6 w-full px-4 py-3 text-sm font-semibold`}
          >
            {t('ui.common.confirm')}
          </button>
        )}
      </div>
    </div>
  );
}

function UpdateProfileForm({ user, initialProfile, onBack, onSuccess, onError, onWarning, onRequestSave, onRegisterReset }) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);
  const [preview, setPreview] = useState(initialProfile?.profile_avatar_url ?? '');
  const [gender, setGender] = useState(initialProfile?.gender ?? '');
  const [removePhoto, setRemovePhoto] = useState(false);
  const formRef = useRef(null);
  const photoRef = useRef(null);

  const defaultAvatar = (nextGender) => {
    if (nextGender === 'female') return user?.default_female_avatar ?? '';
    if (nextGender === 'male') return user?.default_male_avatar ?? '';
    return '';
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    setRemovePhoto(false);
    setPreview(file ? URL.createObjectURL(file) : defaultAvatar(gender));
  };

  const handleGenderChange = (nextGender) => {
    setGender(nextGender);
    if (!photoRef.current?.files?.length && !removePhoto) {
      setPreview(user?.profile_avatar_url || defaultAvatar(nextGender));
    }
  };

  const resetForm = useCallback(() => {
    const nextGender = initialProfile?.gender ?? '';
    setErrors({});
    setProcessing(false);
    setRemovePhoto(false);
    setGender(nextGender);
    setPreview(initialProfile?.profile_avatar_url ?? '');

    if (photoRef.current) {
      photoRef.current.value = '';
    }

    const form = formRef.current;
    if (!form) return;

    form.reset();
    const nameInput = form.elements.namedItem('name');
    const emailInput = form.elements.namedItem('email');
    const phoneInput = form.elements.namedItem('phone');
    if (nameInput) nameInput.value = initialProfile?.name ?? '';
    if (emailInput) emailInput.value = initialProfile?.email ?? '';
    if (phoneInput) phoneInput.value = initialProfile?.phone ?? '';
  }, [initialProfile]);

  useEffect(() => {
    onRegisterReset?.(resetForm);
    return () => {
      onRegisterReset?.(null);
    };
  }, [onRegisterReset, resetForm]);

  const submitProfileUpdate = async (formData) => {
    setProcessing(true);
    try {
      const res = await api.patch('/profile', formData);
      if (res.user) {
        updateUser(res.user);
        setGender(res.user.gender ?? '');
        setRemovePhoto(false);
        setPreview(res.user.profile_avatar_url ?? '');
      }
      if (photoRef.current) {
        photoRef.current.value = '';
      }
      onSuccess(t('ui.profile.saved'));
    } catch (err) {
      if (err.errors) {
        setErrors(err.errors);
        onError?.(t(`ui.auth.errors.${getFirstErrorMessage(err.errors)}`, getFirstErrorMessage(err.errors)));
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (processing) return;
    setErrors({});
    const formData = new FormData(e.target);

    const hasChangedProfile =
      (formData.get('name') ?? '') !== (initialProfile?.name ?? '') ||
      (formData.get('email') ?? '') !== (initialProfile?.email ?? '') ||
      (formData.get('phone') ?? '') !== (initialProfile?.phone ?? '') ||
      (formData.get('gender') ?? '') !== (initialProfile?.gender ?? '') ||
      Boolean(photoRef.current?.files?.length) ||
      removePhoto;

    if (!hasChangedProfile) {
      onWarning?.(t('ui.profile.no_changes_warning', 'Aucune modification apportée.'));
      return;
    }

    if (onRequestSave) {
      onRequestSave(() => submitProfileUpdate(formData));
      return;
    }
    submitProfileUpdate(formData);
  };

  return (
    <section className={profileCardClass}>
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-[1.35rem] font-semibold text-[#431407]">{t('ui.profile.info_title')}</h2>
          <p className="text-sm text-[#9a3412]">{t('ui.profile.info_desc')}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className={`${profileBackButtonClass} shrink-0 px-6 py-2.5 text-sm`}
        >
          {t('ui.common.back', 'Retour')}
        </button>
      </header>
      <form ref={formRef} onSubmit={handleSubmit} className="mt-7 space-y-5">
        <div className="flex flex-col items-center gap-3 rounded-[28px] bg-[radial-gradient(circle_at_top,rgba(255,237,213,0.38),rgba(255,255,255,0.96)_46%,rgba(255,255,255,1)_100%)] px-5 py-6 text-center ring-1 ring-[rgba(251,146,60,0.05)]">
          <div className="relative">
            {preview ? (
              <img src={preview} alt={user?.name} className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-[0_14px_30px_rgba(217,119,6,0.18)] ring-1 ring-[#f7c99c]" />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#fbd38d] via-[#f59e0b] to-[#ea580c] text-2xl font-bold text-white shadow-[0_14px_30px_rgba(217,119,6,0.28)]">
                {user?.name?.charAt(0)}
              </div>
            )}
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-r from-[#d97706] via-[#ea580c] to-[#f97316] text-white shadow-[0_12px_24px_rgba(217,119,6,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_28px_rgba(234,88,12,0.34)]"
              aria-label={t('ui.profile.photo_label')}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>
          <div className="space-y-2">
            <p className="text-xs text-[#9a3412]">{t('ui.profile.photo_hint')}</p>
          </div>
          <input
            ref={photoRef}
            name="profile_photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handlePhotoChange}
          />
          {user?.profile_avatar_url && (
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
                  if (e.target.checked) setPreview(defaultAvatar(gender));
                  else setPreview(user.profile_avatar_url);
                }}
              />
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[rgba(251,146,60,0.20)] bg-[#fff7ed] text-[#ea580c] transition-all duration-200 peer-checked:border-transparent peer-checked:bg-gradient-to-r peer-checked:from-[#d97706] peer-checked:via-[#ea580c] peer-checked:to-[#f97316] peer-checked:text-white">
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12 5 5 9-9" />
                </svg>
              </span>
              <span className="transition-colors duration-200 peer-checked:text-[#9a3412]">{t('ui.profile.remove_photo')}</span>
            </label>
          )}
        </div>
        <div>
          <label className={profileLabelClass}>{t('ui.profile.name')}</label>
          <input type="text" name="name" defaultValue={initialProfile?.name} className={profileFieldClass} required autoComplete="name" />
        </div>
        <div>
          <label className={profileLabelClass}>{t('ui.profile.email')}</label>
          <input type="email" name="email" defaultValue={initialProfile?.email} className={profileFieldClass} required autoComplete="username" />
        </div>
        <div>
          <label className={profileLabelClass}>{t('ui.admin_candidates.phone', 'Numéro de téléphone')}</label>
          <input type="tel" name="phone" defaultValue={initialProfile?.phone} className={profileFieldClass} autoComplete="tel" />
        </div>
        <div>
          <label className={profileLabelClass}>{t('ui.admin_candidates.gender', 'Genre')}</label>
          <Select
            name="gender"
            value={gender}
            onChange={handleGenderChange}
            className="profile-select-field mt-2"
            options={[
              { value: '', label: '— Choisir —' },
              { value: 'male', label: t('ui.admin_candidates.gender_male', 'Homme') },
              { value: 'female', label: t('ui.admin_candidates.gender_female', 'Femme') },
            ]}
          />
        </div>
        <div className="pt-2">
          <button type="submit" disabled={processing} className={profileSubmitClass}>{t('ui.common.save')}</button>
        </div>
      </form>
    </section>
  );
}

function UpdatePasswordForm({ onSuccess, onError, onWarning, onRequestSave, onRegisterReset }) {
  const { t } = useTranslation();
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const formRef = useRef(null);

  const resetForm = useCallback(() => {
    setErrors({});
    setProcessing(false);
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    formRef.current?.reset();
  }, []);

  useEffect(() => {
    onRegisterReset?.(resetForm);
    return () => {
      onRegisterReset?.(null);
    };
  }, [onRegisterReset, resetForm]);

  const submitPasswordUpdate = async (formData) => {
    setProcessing(true);
    try {
      await api.put('/password', formData);
      resetForm();
      onSuccess(t('ui.profile.saved'));
    } catch (err) {
      if (err.errors) {
        setErrors(err.errors);
        onError?.(t(`ui.auth.errors.${getFirstErrorMessage(err.errors)}`, getFirstErrorMessage(err.errors)));
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (processing) return;
    setErrors({});
    const formData = Object.fromEntries(new FormData(e.target));

    if (!formData.current_password && !formData.password && !formData.password_confirmation) {
      onWarning?.(t('ui.profile.no_changes_warning', 'Aucune modification apportée.'));
      return;
    }

    if (!formData.current_password || !formData.password || !formData.password_confirmation) {
      onWarning?.(t('ui.profile.password_fields_required_warning', 'Veuillez remplir les trois champs du mot de passe.'));
      return;
    }

    if (formData.password !== formData.password_confirmation) {
      onWarning?.(t('ui.profile.passwords_mismatch_warning', 'Les mots de passe ne correspondent pas.'));
      return;
    }

    if (formData.current_password === formData.password) {
      onWarning?.(t('ui.profile.password_same_as_current_warning', 'Le nouveau mot de passe doit être différent du mot de passe actuel.'));
      return;
    }

    if (onRequestSave) {
      onRequestSave(() => submitPasswordUpdate(formData));
      return;
    }
    submitPasswordUpdate(formData);
  };

  return (
    <section className={profileCardClass}>
      <header className="space-y-1">
          <h2 className="text-[1.35rem] font-semibold text-[#431407]">{t('ui.profile.password_title')}</h2>
          <p className="text-sm text-[#9a3412]">{t('ui.profile.password_desc')}</p>
      </header>
      <form ref={formRef} onSubmit={handleSubmit} className="mt-7 space-y-5">
        <PasswordField
          label={t('ui.profile.current_password')}
          name="current_password"
          autoComplete="current-password"
          visible={showCurrentPassword}
          onToggle={() => setShowCurrentPassword((value) => !value)}
        />
        <PasswordField
          label={t('ui.profile.new_password')}
          name="password"
          autoComplete="new-password"
          visible={showNewPassword}
          onToggle={() => setShowNewPassword((value) => !value)}
        />
        <PasswordField
          label={t('ui.profile.confirm_password')}
          name="password_confirmation"
          autoComplete="new-password"
          visible={showConfirmPassword}
          onToggle={() => setShowConfirmPassword((value) => !value)}
        />
        <div className="pt-2">
          <button type="submit" disabled={processing} className={profileSubmitClass}>{t('ui.common.save')}</button>
        </div>
      </form>
    </section>
  );
}
