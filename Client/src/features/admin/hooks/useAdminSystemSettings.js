import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { isAuthorizedAdminUser } from '../services/adminAuthService';
import { adminSystemSettingsService } from '../services/adminSystemSettingsService';
import {
  diffSystemSettings,
  validateSettingsAuditReason,
  validateSystemSettingsForm,
} from '../validations/adminSystemSettingsUtils';

/**
 * Stateful hook for Screen 64 — Admin System Settings (`/admin/settings`).
 * Manages safe editable application settings, read-only provider/system health telemetry,
 * validation, high-impact confirmation with mandatory audit reason, and error recovery.
 */
export function useAdminSystemSettings() {
  const { user } = useAuth();
  const isAuthorized = isAuthorizedAdminUser(user);

  const [baselineSettings, setBaselineSettings] = useState(null);
  const [draftSettings, setDraftSettings] = useState(null);
  const [isUninitialized, setIsUninitialized] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [lockReason, setLockReason] = useState('');

  const [providers, setProviders] = useState([]);
  const [systemHealth, setSystemHealth] = useState(null);
  const [history, setHistory] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [auditReason, setAuditReason] = useState('');
  const [auditReasonError, setAuditReasonError] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveToast, setSaveToast] = useState('');

  const abortRef = useRef(null);

  const loadSettings = useCallback(async ({ isManualRefresh = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (isManualRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setLoadError(null);

    try {
      const result = await adminSystemSettingsService.fetchSystemSettings({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (!result) {
        setBaselineSettings(null);
        setDraftSettings(null);
        setIsUninitialized(false);
        setProviders([]);
        setSystemHealth(null);
        setHistory([]);
        setLoadError({
          status: 503,
          code: 'SYSTEM_SETTINGS_UNAVAILABLE',
          title: 'System settings unavailable',
          message:
            'The administration server did not return a readable system configuration profile. No placeholder settings are displayed.',
        });
        return;
      }

      setIsUninitialized(result.isUninitialized);
      setIsLocked(result.isLocked);
      setLockReason(result.lockReason || '');
      setBaselineSettings(result.settings);
      setDraftSettings(result.settings);
      setProviders(result.providers);
      setSystemHealth(result.systemHealth);
      setHistory(result.history);
      setFieldErrors({});
      setConfirmOpen(false);
      setSaveError(null);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setBaselineSettings(null);
      setDraftSettings(null);
      setProviders([]);
      setSystemHealth(null);
      setHistory([]);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'ADMIN_SETTINGS_LOAD_FAILED',
        title: err?.title || 'Unable to load system settings',
        message:
          err?.message ||
          'Could not retrieve platform configuration and health telemetry from the protected administration API.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSettings({ isManualRefresh: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadSettings]);

  const canEditSettings = isAuthorized && !isLocked && !isUninitialized && Boolean(draftSettings);

  const { diffs, hasHighImpactChanges } = useMemo(
    () => diffSystemSettings(baselineSettings, draftSettings),
    [baselineSettings, draftSettings]
  );

  const hasUnsavedChanges = diffs.length > 0;

  const handleFieldChange = useCallback(
    (field, value) => {
      if (!canEditSettings || isSaving) return;
      setDraftSettings((prev) => (prev ? { ...prev, [field]: value } : prev));
      setFieldErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
      setSaveError(null);
      setConfirmOpen(false);
    },
    [canEditSettings, isSaving]
  );

  const handleResetBaseline = useCallback(() => {
    if (isSaving || !baselineSettings) return;
    setDraftSettings(baselineSettings);
    setFieldErrors({});
    setConfirmOpen(false);
    setAuditReason('');
    setAuditReasonError('');
    setSaveError(null);
  }, [baselineSettings, isSaving]);

  const handleRequestSave = useCallback(() => {
    if (!canEditSettings || isSaving || !draftSettings) return;

    const validation = validateSystemSettingsForm(draftSettings);
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      setConfirmOpen(false);
      return;
    }

    if (!hasUnsavedChanges) return;

    setFieldErrors({});
    setSaveError(null);
    setAuditReasonError('');
    setConfirmOpen(true);
  }, [canEditSettings, isSaving, draftSettings, hasUnsavedChanges]);

  const handleToggleMaintenanceFromMenu = useCallback(() => {
    if (!canEditSettings || isSaving || !draftSettings) return;
    const nextMode = draftSettings.maintenanceMode === 'Enabled' ? 'Disabled' : 'Enabled';
    const nextDraft = { ...draftSettings, maintenanceMode: nextMode };
    setDraftSettings(nextDraft);

    const validation = validateSystemSettingsForm(nextDraft);
    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      setConfirmOpen(false);
      return;
    }

    setFieldErrors({});
    setSaveError(null);
    setAuditReasonError('');
    setConfirmOpen(true);
  }, [canEditSettings, isSaving, draftSettings]);

  const handleCancelConfirm = useCallback(() => {
    if (isSaving) return;
    setConfirmOpen(false);
    setAuditReasonError('');
  }, [isSaving]);

  const handleApplySettings = useCallback(async () => {
    if (!canEditSettings || isSaving || !draftSettings) return;

    const formCheck = validateSystemSettingsForm(draftSettings);
    if (!formCheck.isValid) {
      setFieldErrors(formCheck.errors);
      setConfirmOpen(false);
      return;
    }

    const reasonCheck = validateSettingsAuditReason(auditReason);
    if (!reasonCheck.isValid) {
      setAuditReasonError(reasonCheck.error);
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveToast('');

    try {
      const updated = await adminSystemSettingsService.updateSystemSettings({
        settings: formCheck.payload,
        auditReason: reasonCheck.value,
        highImpactConfirmed: hasHighImpactChanges,
      });

      setSaveToast('System configuration saved and recorded in audit history.');
      setAuditReason('');
      setAuditReasonError('');
      setConfirmOpen(false);

      if (updated && updated.settings) {
        setBaselineSettings(updated.settings);
        setDraftSettings(updated.settings);
        setIsLocked(updated.isLocked);
        setProviders(updated.providers.length ? updated.providers : providers);
        setSystemHealth(updated.systemHealth || systemHealth);
        setHistory(updated.history.length ? updated.history : history);
      } else {
        await loadSettings({ isManualRefresh: true });
      }
    } catch (err) {
      setSaveError({
        status: err?.status ?? 0,
        isNetwork: err?.status === 0,
        title:
          err?.status === 0
            ? 'Connection interrupted'
            : err?.title || 'Unable to persist configuration',
        message:
          err?.status === 0
            ? 'Could not reach the admin API. Check your network connection and retry; your unsaved edits are preserved below.'
            : err?.message ||
              'The configuration service rejected the update. Your unsaved edits are preserved below.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    canEditSettings,
    isSaving,
    draftSettings,
    auditReason,
    hasHighImpactChanges,
    providers,
    systemHealth,
    history,
    loadSettings,
  ]);

  return {
    canEditSettings,
    isAuthorized,
    isUninitialized,
    isLocked,
    lockReason,
    draftSettings,
    providers,
    systemHealth,
    history,
    diffs,
    hasUnsavedChanges,
    hasHighImpactChanges,
    isLoading,
    isRefreshing,
    loadError,
    fieldErrors,
    confirmOpen,
    auditReason,
    auditReasonError,
    isSaving,
    saveError,
    saveToast,
    handleFieldChange,
    handleResetBaseline,
    handleRequestSave,
    handleToggleMaintenanceFromMenu,
    handleCancelConfirm,
    handleAuditReasonChange: (val) => {
      setAuditReason(val);
      setAuditReasonError('');
      setSaveError(null);
    },
    handleApplySettings,
    dismissToast: () => setSaveToast(''),
    dismissSaveError: () => setSaveError(null),
    reloadSettings: () => loadSettings({ isManualRefresh: false }),
    refreshSettings: () => loadSettings({ isManualRefresh: true }),
  };
}
