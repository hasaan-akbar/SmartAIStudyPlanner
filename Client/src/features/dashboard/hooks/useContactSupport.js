import { useCallback, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { supportService } from '../services/supportService';
import {
  createSupportIdempotencyKey,
  validateSupportForm,
} from '../validations/supportValidation';

const INITIAL_DRAFT = {
  fullName: null,
  email: null,
  category: '',
  subject: '',
  message: '',
};

/**
 * Stateful hook for Screen 50 — Contact Support (`/contact`).
 * Pre-fills authenticated user details, validates all Stitch-defined fields,
 * prevents duplicate submissions via in-flight lock + Idempotency-Key,
 * and displays confirmation strictly after a 2xx server response.
 */
export function useContactSupport() {
  const { user, isAuthenticated } = useAuth();

  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

  const inFlightRef = useRef(false);
  const idempotencyKeyRef = useRef(createSupportIdempotencyKey());

  const defaultFullName = String(user?.fullName ?? user?.name ?? '').trim();
  const defaultEmail = String(user?.email ?? '').trim();

  const formValues = useMemo(
    () => ({
      fullName: draft.fullName !== null ? draft.fullName : defaultFullName,
      email: draft.email !== null ? draft.email : defaultEmail,
      category: draft.category,
      subject: draft.subject,
      message: draft.message,
    }),
    [draft, defaultFullName, defaultEmail]
  );

  const handleFieldChange = useCallback((field, value) => {
    setDraft((prev) => ({
      ...prev,
      [field]: value,
    }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setSubmitError(null);
    idempotencyKeyRef.current = createSupportIdempotencyKey();
  }, []);

  const handleSubmit = useCallback(
    async (event) => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      if (inFlightRef.current || isSubmitting) return;

      const validation = validateSupportForm(formValues);
      if (!validation.isValid) {
        setFieldErrors(validation.errors);
        setSubmitError(null);
        return;
      }

      inFlightRef.current = true;
      setIsSubmitting(true);
      setFieldErrors({});
      setSubmitError(null);

      try {
        const result = await supportService.submitSupportRequest({
          ...validation.sanitized,
          authenticatedUser: isAuthenticated ? user : null,
          idempotencyKey: idempotencyKeyRef.current,
        });
        setSubmissionResult(result);
      } catch (err) {
        if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors({
            fullName: err.fieldErrors.fullName || err.fieldErrors.full_name || undefined,
            email: err.fieldErrors.email || undefined,
            category: err.fieldErrors.category || undefined,
            subject: err.fieldErrors.subject || undefined,
            message: err.fieldErrors.message || undefined,
          });
        }
        setSubmitError({
          status: err?.status ?? 0,
          code: err?.code || 'SUPPORT_SUBMIT_FAILED',
          title: err?.title || 'Unable to submit support request',
          message:
            err?.message ||
            'Your support request could not be submitted right now. Please try again shortly.',
          requestId: err?.requestId || null,
        });
      } finally {
        inFlightRef.current = false;
        setIsSubmitting(false);
      }
    },
    [formValues, isAuthenticated, isSubmitting, user]
  );

  const resetForNewMessage = useCallback(() => {
    setDraft(INITIAL_DRAFT);
    setFieldErrors({});
    setSubmitError(null);
    setSubmissionResult(null);
    idempotencyKeyRef.current = createSupportIdempotencyKey();
  }, []);

  return {
    isAuthenticated,
    authenticatedEmail: isAuthenticated ? defaultEmail : '',
    formValues,
    fieldErrors,
    submitError,
    isSubmitting,
    submissionResult,
    handleFieldChange,
    handleSubmit,
    resetForNewMessage,
  };
}
