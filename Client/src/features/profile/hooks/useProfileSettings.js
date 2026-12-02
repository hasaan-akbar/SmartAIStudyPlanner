import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { profileService } from '../services/profileService';
import {
  cloneProfileFormValues,
  haveProfileValuesChanged,
  mapProfileServerFieldErrors,
  validateAvatarFile,
  validateProfileForm,
} from '../validations/profileValidation';

/**
 * Stateful hook for Screen 37 — Profile Settings (`/settings/profile`).
 * Handles authenticated profile fetch, read-only vs edit mode, field validation,
 * verified backend persistence, optional profile image upload, and cross-app AuthContext sync.
 */
export function useProfileSettings() {
  const { updateUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [formValues, setFormValues] = useState(() => cloneProfileFormValues(null));
  const [isEditing, setIsEditing] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccessText, setSaveSuccessText] = useState('');

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');

  const abortRef = useRef(null);

  const syncAuthUser = useCallback(
    (nextProfile) => {
      if (!nextProfile) return;
      updateUser({
        name: nextProfile.fullName,
        email: nextProfile.email,
        program: nextProfile.academicProgram,
        institution: nextProfile.institution,
        timezone: nextProfile.timezone,
        avatarUrl: nextProfile.avatarUrl,
      });
    },
    [updateUser]
  );

  const loadProfile = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);
    setSaveError(null);
    setAvatarError('');

    try {
      const result = await profileService.fetchProfile({ signal: controller.signal });
      if (controller.signal.aborted) return;

      if (!result) {
        throw {
          status: 500,
          code: 'INVALID_PROFILE_RESPONSE',
          title: 'Unexpected profile response',
          message: 'The server returned an unreadable profile payload.',
        };
      }

      setProfile(result);
      setFormValues(cloneProfileFormValues(result));
      setIsEditing(false);
      setSubmitAttempted(false);
      setServerFieldErrors({});
      syncAuthUser(result);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setProfile(null);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'PROFILE_LOAD_FAILED',
        title: err?.title || 'Unable to load profile',
        message:
          err?.message ||
          'Could not retrieve your student profile from the backend service. Please try again.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [syncAuthUser]);

  useEffect(() => {
    loadProfile();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadProfile]);

  const clientValidation = useMemo(() => validateProfileForm(formValues), [formValues]);

  const mergedFieldErrors = useMemo(
    () => ({
      ...(submitAttempted ? clientValidation.errors : {}),
      ...serverFieldErrors,
    }),
    [submitAttempted, clientValidation.errors, serverFieldErrors]
  );

  const hasUnsavedChanges = useMemo(
    () => (profile ? haveProfileValuesChanged(profile, formValues) : false),
    [profile, formValues]
  );

  const startEditing = useCallback(() => {
    if (!profile) return;
    setFormValues(cloneProfileFormValues(profile));
    setSubmitAttempted(false);
    setServerFieldErrors({});
    setSaveError(null);
    setSaveSuccessText('');
    setAvatarError('');
    setIsEditing(true);
  }, [profile]);

  const cancelEditing = useCallback(() => {
    if (!profile || isSaving) return;
    setFormValues(cloneProfileFormValues(profile));
    setSubmitAttempted(false);
    setServerFieldErrors({});
    setSaveError(null);
    setAvatarError('');
    setIsEditing(false);
  }, [profile, isSaving]);

  const updateField = useCallback((fieldName, value) => {
    setFormValues((prev) => ({ ...prev, [fieldName]: value }));
    setServerFieldErrors((prev) => {
      if (!prev[fieldName]) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setSaveError(null);
  }, []);

  const saveProfile = useCallback(async () => {
    if (!profile || isSaving) return false;
    setSubmitAttempted(true);
    setSaveError(null);
    setSaveSuccessText('');

    const check = validateProfileForm(formValues);
    if (!check.isValid) {
      return false;
    }

    if (!haveProfileValuesChanged(profile, formValues)) {
      setIsEditing(false);
      return true;
    }

    setIsSaving(true);
    setServerFieldErrors({});

    try {
      const updated = await profileService.updateProfile(formValues);
      const nextProfile = updated
        ? { ...profile, ...updated }
        : {
            ...profile,
            fullName: formValues.fullName.trim(),
            email: formValues.email.trim(),
            academicProgram: formValues.academicProgram.trim(),
            institution: formValues.institution.trim(),
            timezone: formValues.timezone.trim(),
          };

      setProfile(nextProfile);
      setFormValues(cloneProfileFormValues(nextProfile));
      setIsEditing(false);
      setSubmitAttempted(false);
      syncAuthUser(nextProfile);
      emitDashboardInvalidate();
      setSaveSuccessText('Profile settings saved successfully.');
      return true;
    } catch (err) {
      const mappedFields = mapProfileServerFieldErrors(err?.fieldErrors);
      if (Object.keys(mappedFields).length > 0) {
        setServerFieldErrors(mappedFields);
      }
      setSaveError({
        status: err?.status ?? 0,
        code: err?.code || 'PROFILE_SAVE_FAILED',
        title: err?.title || 'Unable to save profile changes',
        message:
          err?.message ||
          'Your profile updates could not be persisted by the server. Please try again.',
        requestId: err?.requestId || null,
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [profile, formValues, isSaving, syncAuthUser]);

  const handleAvatarSelected = useCallback(
    async (file) => {
      if (!profile || isUploadingAvatar) return;
      setAvatarError('');
      setSaveSuccessText('');

      const check = validateAvatarFile(file);
      if (!check.isValid) {
        setAvatarError(check.error);
        return;
      }

      setIsUploadingAvatar(true);
      try {
        const result = await profileService.uploadAvatar(file);
        if (!result?.avatarUrl) {
          setAvatarError('The server did not return a profile photo URL.');
          return;
        }
        const nextProfile = { ...profile, avatarUrl: result.avatarUrl };
        setProfile(nextProfile);
        syncAuthUser(nextProfile);
        emitDashboardInvalidate();
        setSaveSuccessText('Profile photo updated successfully.');
      } catch (err) {
        setAvatarError(
          err?.message ||
            'Could not upload your profile photo. Please try again when the backend service is available.'
        );
      } finally {
        setIsUploadingAvatar(false);
      }
    },
    [profile, isUploadingAvatar, syncAuthUser]
  );

  const handleRemoveAvatar = useCallback(async () => {
    if (!profile?.avatarUrl || isUploadingAvatar) return;
    setAvatarError('');
    setSaveSuccessText('');
    setIsUploadingAvatar(true);

    try {
      await profileService.removeAvatar();
      const nextProfile = { ...profile, avatarUrl: null };
      setProfile(nextProfile);
      syncAuthUser(nextProfile);
      emitDashboardInvalidate();
      setSaveSuccessText('Profile photo removed.');
    } catch (err) {
      setAvatarError(err?.message || 'Could not remove your profile photo. Please try again.');
    } finally {
      setIsUploadingAvatar(false);
    }
  }, [profile, isUploadingAvatar, syncAuthUser]);

  return {
    profile,
    formValues,
    fieldErrors: mergedFieldErrors,
    isEditing,
    hasUnsavedChanges,
    isLoading,
    loadError,
    isSaving,
    saveError,
    saveSuccessText,
    isUploadingAvatar,
    avatarError,
    startEditing,
    cancelEditing,
    updateField,
    saveProfile,
    handleAvatarSelected,
    handleRemoveAvatar,
    reloadProfile: loadProfile,
  };
}
