import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { securityService } from '../services/securityService';
import {
  evaluateAccountPasswordRules,
  mapSecurityServerFieldErrors,
  validateChangePasswordForm,
} from '../validations/securityValidation';

const INITIAL_PASSWORD_FORM = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

/**
 * Stateful hook for Screen 38 — Account Security (`/settings/security`).
 * Strictly performs real backend password updates and session revocation without
 * frontend-only simulations.
 */
export function useAccountSecurity() {
  const [formValues, setFormValues] = useState(INITIAL_PASSWORD_FORM);
  const [visibility, setVisibility] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState({});
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccessText, setPasswordSuccessText] = useState('');
  const [passwordError, setPasswordError] = useState(null);

  const [sessions, setSessions] = useState([]);
  const [canRevokeSessions, setCanRevokeSessions] = useState(true);
  const [isLoadingSessions, setIsLoadingSessions] = useState(true);
  const [sessionsError, setSessionsError] = useState(null);

  const [confirmDialog, setConfirmDialog] = useState(null); // { mode: 'single' | 'others', session?: object }
  const [isRevoking, setIsRevoking] = useState(false);
  const [sessionActionFeedback, setSessionActionFeedback] = useState('');
  const [sessionActionError, setSessionActionError] = useState(null);

  const abortRef = useRef(null);

  const loadSessions = useCallback(async ({ silent = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (!silent) setIsLoadingSessions(true);
    setSessionsError(null);

    try {
      const result = await securityService.listActiveSessions({ signal: controller.signal });
      if (controller.signal.aborted) return;

      setSessions(result.sessions);
      setCanRevokeSessions(Boolean(result.capabilities?.sessionRevocation));
      setSessionsError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setSessions([]);
      setSessionsError({
        status: err?.status ?? 0,
        code: err?.code || 'SESSIONS_LOAD_FAILED',
        title: err?.title || 'Unable to load active sessions',
        message:
          err?.message ||
          'Active session inspection is currently unavailable from the backend service.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingSessions(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSessions();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadSessions]);

  const passwordRules = useMemo(
    () => evaluateAccountPasswordRules(formValues.newPassword),
    [formValues.newPassword]
  );

  const clientValidation = useMemo(
    () => validateChangePasswordForm(formValues),
    [formValues]
  );

  const fieldErrors = useMemo(
    () => ({
      ...(submitAttempted ? clientValidation.errors : {}),
      ...serverFieldErrors,
    }),
    [submitAttempted, clientValidation.errors, serverFieldErrors]
  );

  const otherSessions = useMemo(
    () => sessions.filter((sess) => !sess.isCurrent),
    [sessions]
  );

  const updateField = useCallback((field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setServerFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setPasswordError(null);
    setPasswordSuccessText('');
  }, []);

  const toggleFieldVisibility = useCallback((field) => {
    setVisibility((prev) => ({ ...prev, [field]: !prev[field] }));
  }, []);

  const submitPasswordChange = useCallback(async () => {
    if (isChangingPassword) return false;
    setSubmitAttempted(true);
    setPasswordSuccessText('');
    setPasswordError(null);
    setServerFieldErrors({});

    const check = validateChangePasswordForm(formValues);
    if (!check.isValid) {
      setPasswordError({
        status: 0,
        code: 'CLIENT_VALIDATION_FAILED',
        title: 'Please check your password details',
        message: 'Please resolve the highlighted password errors below before saving.',
      });
      return false;
    }

    setIsChangingPassword(true);
    try {
      await securityService.changePassword(formValues);
      setFormValues(INITIAL_PASSWORD_FORM);
      setVisibility({
        currentPassword: false,
        newPassword: false,
        confirmPassword: false,
      });
      setSubmitAttempted(false);
      setServerFieldErrors({});
      setPasswordSuccessText(
        'Your password has been updated. Use your new password the next time you sign in.'
      );
      loadSessions({ silent: true });
      return true;
    } catch (err) {
      const mapped = mapSecurityServerFieldErrors(err?.fieldErrors);
      if (Object.keys(mapped).length > 0) {
        setServerFieldErrors(mapped);
      }
      setPasswordError({
        status: err?.status ?? 0,
        code: err?.code || 'PASSWORD_CHANGE_FAILED',
        title: err?.title || 'Unable to update password',
        message:
          err?.message ||
          'Your password could not be updated by the server. Please verify your current password and try again.',
        requestId: err?.requestId || null,
      });
      return false;
    } finally {
      setIsChangingPassword(false);
    }
  }, [formValues, isChangingPassword, loadSessions]);

  const requestRevokeSession = useCallback((session) => {
    if (!session || session.isCurrent) return;
    setSessionActionError(null);
    setSessionActionFeedback('');
    setConfirmDialog({ mode: 'single', session });
  }, []);

  const requestRevokeOtherSessions = useCallback(() => {
    if (otherSessions.length === 0) return;
    setSessionActionError(null);
    setSessionActionFeedback('');
    setConfirmDialog({ mode: 'others' });
  }, [otherSessions.length]);

  const closeConfirmDialog = useCallback(() => {
    if (isRevoking) return;
    setConfirmDialog(null);
  }, [isRevoking]);

  const confirmRevocation = useCallback(async () => {
    if (!confirmDialog || isRevoking) return;
    setIsRevoking(true);
    setSessionActionError(null);
    setSessionActionFeedback('');

    try {
      if (confirmDialog.mode === 'single' && confirmDialog.session) {
        await securityService.revokeSession(confirmDialog.session.id);
        setSessions((prev) => prev.filter((item) => item.id !== confirmDialog.session.id));
        setSessionActionFeedback(
          `Signed out "${confirmDialog.session.deviceLabel}" successfully.`
        );
      } else if (confirmDialog.mode === 'others') {
        await securityService.revokeOtherSessions();
        setSessions((prev) => prev.filter((item) => item.isCurrent));
        setSessionActionFeedback('Signed out all other active devices.');
      }
      setConfirmDialog(null);
    } catch (err) {
      setConfirmDialog(null);
      setSessionActionError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to revoke session',
        message:
          err?.message ||
          'The server could not revoke the selected session. Please try again.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsRevoking(false);
    }
  }, [confirmDialog, isRevoking]);

  return {
    formValues,
    visibility,
    passwordRules,
    fieldErrors,
    isChangingPassword,
    passwordSuccessText,
    passwordError,
    sessions,
    otherSessions,
    canRevokeSessions,
    isLoadingSessions,
    sessionsError,
    confirmDialog,
    isRevoking,
    sessionActionFeedback,
    sessionActionError,
    updateField,
    toggleFieldVisibility,
    submitPasswordChange,
    reloadSessions: () => loadSessions({ silent: false }),
    requestRevokeSession,
    requestRevokeOtherSessions,
    closeConfirmDialog,
    confirmRevocation,
  };
}
