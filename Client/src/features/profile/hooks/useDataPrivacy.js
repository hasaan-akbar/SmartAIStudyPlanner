import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';
import { useAuth } from '../../auth/hooks/useAuth';
import { dataPrivacyService } from '../services/dataPrivacyService';
import {
  DELETION_CONFIRMATION_PHRASE,
  validateDeletionConfirmation,
} from '../validations/dataPrivacyValidation';

/**
 * Stateful hook for Screen 39 — Data & Privacy (`/settings/data-privacy`).
 * Enforces real backend authorization and audit confirmation before reporting any export
 * as queued or any account data as scheduled/deleted.
 */
export function useDataPrivacy() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [privacyStatus, setPrivacyStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [exportFormat, setExportFormat] = useState('json');
  const [isRequestingExport, setIsRequestingExport] = useState(false);

  const [isSavingConsents, setIsSavingConsents] = useState(false);

  const [deleteDialogStep, setDeleteDialogStep] = useState(null); // null | 1 | 2
  const [deleteAckChecked, setDeleteAckChecked] = useState(false);
  const [deleteConfirmPhrase, setDeleteConfirmPhrase] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteValidationError, setDeleteValidationError] = useState('');
  const [isSubmittingDeletion, setIsSubmittingDeletion] = useState(false);

  const [statusBanner, setStatusBanner] = useState('');
  const [actionError, setActionError] = useState(null);

  const abortRef = useRef(null);

  const loadPrivacyStatus = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const result = await dataPrivacyService.fetchPrivacyStatus({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      setPrivacyStatus(result);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setPrivacyStatus(null);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'PRIVACY_STATUS_LOAD_FAILED',
        title: err?.title || 'Unable to load privacy status',
        message:
          err?.message ||
          'Could not retrieve your account data export and privacy status from the backend service.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadPrivacyStatus();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadPrivacyStatus]);

  const resolvedEmail = privacyStatus?.verifiedEmail || user?.email || '';
  const exportSupported = privacyStatus ? Boolean(privacyStatus.capabilities?.dataExport) : false;
  const deletionSupported = privacyStatus
    ? Boolean(privacyStatus.capabilities?.accountDeletion)
    : true;
  const requirePasswordForDeletion = Boolean(
    privacyStatus?.capabilities?.requirePasswordForDeletion
  );

  const isExportInProgress = ['queued', 'processing', 'pending'].includes(
    privacyStatus?.latestExport?.status
  );

  const hasPendingDeletion = Boolean(
    privacyStatus?.deletionRequest &&
      ['pending', 'scheduled', 'processing', 'deleted'].includes(
        privacyStatus.deletionRequest.status
      )
  );

  const submitDataExport = useCallback(async () => {
    if (isRequestingExport || isExportInProgress || !exportSupported) return;
    setActionError(null);
    setStatusBanner('');
    setIsRequestingExport(true);

    try {
      const exportReq = await dataPrivacyService.requestDataExport({ format: exportFormat });
      const formatLabel = exportFormat === 'csv' ? 'CSV Bundle' : 'JSON';

      setPrivacyStatus((prev) =>
        prev
          ? {
              ...prev,
              latestExport: exportReq || {
                requestId: 'PENDING',
                format: exportFormat,
                status: 'processing',
                requestedAt: new Date().toISOString(),
                expiresAt: null,
              },
            }
          : prev
      );

      const idPart = exportReq?.requestId ? ` (${exportReq.requestId})` : '';
      const emailPart = resolvedEmail ? ` ${resolvedEmail}` : ' your verified email';
      setStatusBanner(
        `Data export request${idPart} queued. We will email${emailPart} when your ${formatLabel} archive is ready.`
      );
    } catch (err) {
      setActionError({
        status: err?.status ?? 0,
        code: err?.code || 'EXPORT_REQUEST_FAILED',
        title: err?.title || 'Unable to request data export',
        message:
          err?.message ||
          'The backend could not queue your data export request. Please try again later.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsRequestingExport(false);
    }
  }, [isRequestingExport, isExportInProgress, exportSupported, exportFormat, resolvedEmail]);

  const toggleConsent = useCallback(
    async (key) => {
      if (!privacyStatus?.consents || isSavingConsents) return;
      setActionError(null);
      setStatusBanner('');
      setIsSavingConsents(true);

      const nextConsents = {
        ...privacyStatus.consents,
        [key]: !privacyStatus.consents[key],
      };

      try {
        const confirmed = await dataPrivacyService.updateConsents(nextConsents);
        setPrivacyStatus((prev) => (prev ? { ...prev, consents: confirmed } : prev));
        setStatusBanner('Privacy consent preference saved.');
      } catch (err) {
        setActionError({
          status: err?.status ?? 0,
          code: err?.code || 'CONSENT_UPDATE_FAILED',
          title: err?.title || 'Unable to update privacy preference',
          message:
            err?.message ||
            'Your privacy preference could not be saved by the backend server.',
          requestId: err?.requestId || null,
        });
      } finally {
        setIsSavingConsents(false);
      }
    },
    [privacyStatus, isSavingConsents]
  );

  const openDeleteStep1 = useCallback(() => {
    if (hasPendingDeletion || !deletionSupported) return;
    setActionError(null);
    setDeleteValidationError('');
    setDeleteDialogStep(1);
  }, [hasPendingDeletion, deletionSupported]);

  const proceedToDeleteStep2 = useCallback(() => {
    setDeleteAckChecked(false);
    setDeleteConfirmPhrase('');
    setDeletePassword('');
    setDeleteValidationError('');
    setDeleteDialogStep(2);
  }, []);

  const closeDeleteDialogs = useCallback(() => {
    if (isSubmittingDeletion) return;
    setDeleteDialogStep(null);
    setDeleteValidationError('');
  }, [isSubmittingDeletion]);

  const isStep2Valid =
    deleteAckChecked &&
    deleteConfirmPhrase.trim() === DELETION_CONFIRMATION_PHRASE &&
    (!requirePasswordForDeletion || deletePassword.trim().length > 0);

  const submitAccountDeletion = useCallback(async () => {
    if (isSubmittingDeletion) return;

    const validation = validateDeletionConfirmation({
      acknowledged: deleteAckChecked,
      phrase: deleteConfirmPhrase,
      requirePassword: requirePasswordForDeletion,
      currentPassword: deletePassword,
    });

    if (!validation.isValid) {
      setDeleteValidationError(
        validation.errors.confirmation || validation.errors.currentPassword || 'Confirmation required.'
      );
      return;
    }

    setDeleteValidationError('');
    setActionError(null);
    setStatusBanner('');
    setIsSubmittingDeletion(true);

    try {
      const confirmed = await dataPrivacyService.requestAccountDeletion({
        confirmationPhrase: deleteConfirmPhrase.trim(),
        acknowledgedRetentionPolicy: deleteAckChecked,
        currentPassword: requirePasswordForDeletion ? deletePassword : undefined,
      });

      setDeleteDialogStep(null);
      setDeletePassword('');
      setDeleteConfirmPhrase('');
      setDeleteAckChecked(false);

      if (confirmed?.deletedImmediately) {
        await logout();
        navigate(AUTH_ROUTES.LOGIN, { replace: true });
        return;
      }

      setPrivacyStatus((prev) =>
        prev
          ? {
              ...prev,
              deletionRequest: confirmed || {
                requestId: null,
                status: 'scheduled',
                requestedAt: new Date().toISOString(),
              },
            }
          : prev
      );

      const refPart = confirmed?.requestId ? ` (Audit Ref: ${confirmed.requestId})` : '';
      const emailLabel = resolvedEmail || 'your account';
      setStatusBanner(
        `Account deletion confirmed and scheduled for ${emailLabel}${refPart}. Active sessions are being revoked; required billing and audit logs will be retained per policy.`
      );
    } catch (err) {
      setDeleteDialogStep(null);
      setActionError({
        status: err?.status ?? 0,
        code: err?.code || 'ACCOUNT_DELETION_FAILED',
        title: err?.title || 'Account deletion request was not completed',
        message:
          err?.message ||
          'The backend could not process your account deletion request. No account data has been deleted.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsSubmittingDeletion(false);
    }
  }, [
    isSubmittingDeletion,
    deleteAckChecked,
    deleteConfirmPhrase,
    requirePasswordForDeletion,
    deletePassword,
    logout,
    navigate,
    resolvedEmail,
  ]);

  return {
    privacyStatus,
    resolvedEmail,
    exportFormat,
    exportSupported,
    deletionSupported,
    requirePasswordForDeletion,
    isExportInProgress,
    hasPendingDeletion,
    isLoading,
    loadError,
    isRequestingExport,
    isSavingConsents,
    deleteDialogStep,
    deleteAckChecked,
    deleteConfirmPhrase,
    deletePassword,
    deleteValidationError,
    isStep2Valid,
    isSubmittingDeletion,
    statusBanner,
    actionError,
    setExportFormat,
    setDeleteAckChecked,
    setDeleteConfirmPhrase,
    setDeletePassword,
    submitDataExport,
    toggleConsent,
    openDeleteStep1,
    proceedToDeleteStep2,
    closeDeleteDialogs,
    submitAccountDeletion,
    reloadPrivacyStatus: loadPrivacyStatus,
  };
}
