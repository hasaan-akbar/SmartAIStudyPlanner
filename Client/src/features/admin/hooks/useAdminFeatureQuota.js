import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { isAuthorizedAdminUser } from '../services/adminAuthService';
import { adminFeatureQuotaService } from '../services/adminFeatureQuotaService';
import {
  diffFeatureQuotaRules,
  validateEntitlementAuditNote,
  validateFeatureQuotaChanges,
} from '../validations/adminFeatureQuotaUtils';

/**
 * Stateful hook for Screen 59 — Admin Feature & Quota Configuration (`/admin/features-quotas`).
 * Manages server-loaded entitlement rules, plan filtering, draft edits, row-level validation,
 * mandatory audit-note confirmation panel, and protected backend persistence.
 */
export function useAdminFeatureQuota() {
  const { user } = useAuth();
  const canConfigureQuotas = isAuthorizedAdminUser(user);

  const [policyVersion, setPolicyVersion] = useState(null);
  const [baselineRules, setBaselineRules] = useState([]);
  const [draftRules, setDraftRules] = useState([]);
  const [auditLog, setAuditLog] = useState([]);

  const [planFilter, setPlanFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [rowErrors, setRowErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingChanges, setPendingChanges] = useState([]);
  const [pendingDiffs, setPendingDiffs] = useState([]);
  const [auditNote, setAuditNote] = useState('');
  const [auditNoteError, setAuditNoteError] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveToast, setSaveToast] = useState('');

  const abortRef = useRef(null);

  const loadConfiguration = useCallback(async ({ isManualRefresh = false } = {}) => {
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
      const result = await adminFeatureQuotaService.fetchConfiguration({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (!result) {
        setPolicyVersion(null);
        setBaselineRules([]);
        setDraftRules([]);
        setAuditLog([]);
        setLoadError({
          status: 503,
          code: 'QUOTA_CONFIG_UNAVAILABLE',
          title: 'Feature & quota configuration unavailable',
          message:
            'The backend policy service did not return a readable entitlement configuration. No client-side fallback rules are shown.',
        });
        return;
      }

      setPolicyVersion(result.policyVersion);
      setBaselineRules(result.rules);
      setDraftRules(result.rules);
      setAuditLog(result.auditLog);
      setRowErrors({});
      setConfirmOpen(false);
      setPendingChanges([]);
      setPendingDiffs([]);
      setSaveError(null);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setPolicyVersion(null);
      setBaselineRules([]);
      setDraftRules([]);
      setAuditLog([]);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'ADMIN_QUOTAS_LOAD_FAILED',
        title: err?.title || 'Unable to load feature & quota configuration',
        message:
          err?.message ||
          'Could not retrieve server entitlement rules from the protected administration backend.',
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
    loadConfiguration({ isManualRefresh: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadConfiguration]);

  const availablePlans = useMemo(() => {
    const unique = new Set();
    for (const rule of baselineRules) {
      if (rule.planName) unique.add(rule.planName);
    }
    return Array.from(unique);
  }, [baselineRules]);

  const filteredRules = useMemo(() => {
    if (planFilter === 'all') return draftRules;
    return draftRules.filter((rule) => rule.planName === planFilter);
  }, [draftRules, planFilter]);

  const dirtyDiffs = useMemo(
    () => diffFeatureQuotaRules(baselineRules, draftRules),
    [baselineRules, draftRules]
  );

  const dirtyRuleIds = useMemo(() => new Set(dirtyDiffs.map((d) => d.id)), [dirtyDiffs]);
  const hasUnsavedChanges = dirtyDiffs.length > 0;

  const handleRuleFieldChange = useCallback(
    (ruleId, field, value) => {
      if (!canConfigureQuotas || isSaving) return;

      setDraftRules((prev) =>
        prev.map((rule) => {
          if (rule.id !== ruleId) return rule;
          const next = { ...rule, [field]: value };

          // Keep interdependent status / limit / period transitions consistent while still validating on save.
          if (field === 'status' && value === 'Disabled') {
            next.limit = '0';
            next.period = 'None';
          } else if (field === 'status' && value === 'Enabled') {
            if (next.period === 'None') next.period = 'Monthly';
            if (next.limit === '0') next.limit = '1';
          } else if (field === 'period' && value === 'Unlimited') {
            next.limit = 'Unlimited';
            next.status = 'Enabled';
          } else if (field === 'period' && value === 'None' && next.status === 'Disabled') {
            next.limit = '0';
          } else if (
            field === 'period' &&
            value !== 'Unlimited' &&
            value !== 'None' &&
            String(next.limit).toLowerCase() === 'unlimited'
          ) {
            next.limit = '1';
          }

          return next;
        })
      );

      setRowErrors((prev) => {
        if (!prev[ruleId]) return prev;
        const copy = { ...prev };
        delete copy[ruleId];
        return copy;
      });
      setSaveError(null);
      setConfirmOpen(false);
    },
    [canConfigureQuotas, isSaving]
  );

  const handleResetDraft = useCallback(() => {
    if (isSaving) return;
    setDraftRules(baselineRules);
    setRowErrors({});
    setConfirmOpen(false);
    setPendingChanges([]);
    setPendingDiffs([]);
    setAuditNote('');
    setAuditNoteError('');
    setSaveError(null);
  }, [baselineRules, isSaving]);

  const handleRequestSave = useCallback(() => {
    if (!canConfigureQuotas || isSaving) return;

    const validation = validateFeatureQuotaChanges(baselineRules, draftRules);
    if (!validation.hasChanges) return;

    if (!validation.isValid) {
      setRowErrors(validation.rowErrors);
      setConfirmOpen(false);
      return;
    }

    setRowErrors({});
    setSaveError(null);
    setAuditNoteError('');
    setPendingChanges(validation.changesPayload);
    setPendingDiffs(validation.diffs);
    setConfirmOpen(true);
  }, [canConfigureQuotas, isSaving, baselineRules, draftRules]);

  const handleCancelConfirm = useCallback(() => {
    if (isSaving) return;
    setConfirmOpen(false);
    setAuditNoteError('');
    setSaveError(null);
  }, [isSaving]);

  const handleAuditNoteChange = useCallback((value) => {
    setAuditNote(value);
    setAuditNoteError('');
    setSaveError(null);
  }, []);

  const handlePublishPolicy = useCallback(async () => {
    if (!canConfigureQuotas || isSaving || pendingChanges.length === 0) return;

    const noteCheck = validateEntitlementAuditNote(auditNote);
    if (!noteCheck.isValid) {
      setAuditNoteError(noteCheck.error);
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveToast('');

    try {
      const response = await adminFeatureQuotaService.publishPolicyUpdate({
        policyVersion,
        auditNote: noteCheck.value,
        changes: pendingChanges,
      });

      const publishedVersion = response.policyVersion;
      setSaveToast(
        publishedVersion
          ? `Server entitlement policy updated (${publishedVersion}) and recorded in audit log.`
          : 'Server entitlement policy updated and recorded in audit log.'
      );
      setAuditNote('');
      setAuditNoteError('');
      setConfirmOpen(false);
      setPendingChanges([]);
      setPendingDiffs([]);

      if (response.snapshot) {
        setPolicyVersion(response.snapshot.policyVersion ?? publishedVersion);
        setBaselineRules(response.snapshot.rules);
        setDraftRules(response.snapshot.rules);
        setAuditLog(response.snapshot.auditLog);
      } else {
        await loadConfiguration({ isManualRefresh: true });
      }
    } catch (err) {
      setSaveError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to publish entitlement policy',
        message:
          err?.message ||
          'The backend policy service rejected or could not persist these quota changes. Live server limits remain unchanged.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    canConfigureQuotas,
    isSaving,
    pendingChanges,
    auditNote,
    policyVersion,
    loadConfiguration,
  ]);

  return {
    canConfigureQuotas,
    policyVersion,
    availablePlans,
    planFilter,
    setPlanFilter,
    filteredRules,
    auditLog,
    dirtyDiffs,
    dirtyRuleIds,
    hasUnsavedChanges,
    isLoading,
    isRefreshing,
    loadError,
    rowErrors,
    confirmOpen,
    pendingDiffs,
    auditNote,
    auditNoteError,
    isSaving,
    saveError,
    saveToast,
    handleRuleFieldChange,
    handleResetDraft,
    handleRequestSave,
    handleCancelConfirm,
    handleAuditNoteChange,
    handlePublishPolicy,
    dismissToast: () => setSaveToast(''),
    reloadConfiguration: () => loadConfiguration({ isManualRefresh: false }),
    refreshConfiguration: () => loadConfiguration({ isManualRefresh: true }),
  };
}
