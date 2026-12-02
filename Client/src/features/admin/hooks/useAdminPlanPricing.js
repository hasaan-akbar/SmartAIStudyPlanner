import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { isAuthorizedAdminUser } from '../services/adminAuthService';
import { adminPlansService } from '../services/adminPlansService';
import { validateAdminPlanForm } from '../validations/adminPlanPricingUtils';

const EMPTY_FORM = {
  name: '',
  code: '',
  status: 'Active',
  price: '',
  currency: 'USD',
  interval: 'Monthly',
  changeNote: '',
  confirmedBusinessRules: false,
};

/**
 * Stateful hook for Screen 58 — Admin Plan & Pricing Configuration (`/admin/plans`).
 * Enforces admin RBAC, validates plan fields, requires explicit confirmation before publishing,
 * and persists updates strictly through protected backend APIs while preserving settled history.
 */
export function useAdminPlanPricing() {
  const { user } = useAuth();
  const canModifyPlans = isAuthorizedAdminUser(user);

  const [plans, setPlans] = useState([]);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});

  const [publishPreview, setPublishPreview] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveToast, setSaveToast] = useState('');
  const [saveError, setSaveError] = useState(null);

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
      const result = await adminPlansService.fetchPlanConfiguration({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (!result) {
        setPlans([]);
        setHistory([]);
        setLoadError({
          status: 503,
          code: 'PLAN_CONFIG_UNAVAILABLE',
          title: 'Plan configuration unavailable',
          message:
            'The administration server did not return a readable subscription plan catalog. No placeholder plans are displayed.',
        });
        return;
      }

      setPlans(result.plans);
      setHistory(result.history);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setPlans([]);
      setHistory([]);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'ADMIN_PLANS_LOAD_FAILED',
        title: err?.title || 'Unable to load plan configuration',
        message:
          err?.message ||
          'Could not retrieve configured subscription plans from the protected administration backend.',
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

  const openCreateEditor = useCallback(() => {
    if (!canModifyPlans) return;
    setEditingPlan(null);
    setFormValues(EMPTY_FORM);
    setFormErrors({});
    setSaveError(null);
    setPublishPreview(null);
    setEditorOpen(true);
  }, [canModifyPlans]);

  const openEditEditor = useCallback(
    (plan) => {
      if (!canModifyPlans || !plan) return;
      setEditingPlan(plan);
      setFormValues({
        name: plan.name,
        code: plan.code,
        status: plan.status,
        price: plan.priceDecimal,
        currency: plan.currency,
        interval: plan.interval,
        changeNote: '',
        confirmedBusinessRules: false,
      });
      setFormErrors({});
      setSaveError(null);
      setPublishPreview(null);
      setEditorOpen(true);
    },
    [canModifyPlans]
  );

  const closeEditor = useCallback(() => {
    if (isSaving) return;
    setEditorOpen(false);
    setEditingPlan(null);
    setPublishPreview(null);
    setFormErrors({});
    setSaveError(null);
  }, [isSaving]);

  const handleFieldChange = useCallback((field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setSaveError(null);
  }, []);

  const requestPublishConfirmation = useCallback(
    (event) => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      if (!canModifyPlans || isSaving) return;

      const validation = validateAdminPlanForm(formValues, {
        existingPlans: plans,
        editingPlanId: editingPlan?.id ?? null,
      });

      if (!validation.isValid) {
        setFormErrors(validation.errors);
        return;
      }

      setFormErrors({});
      setSaveError(null);
      setPublishPreview({
        isNew: !editingPlan,
        editingPlanId: editingPlan?.id ?? null,
        payload: validation.payload,
      });
    },
    [canModifyPlans, isSaving, formValues, plans, editingPlan]
  );

  const cancelPublishConfirmation = useCallback(() => {
    if (isSaving) return;
    setPublishPreview(null);
  }, [isSaving]);

  const confirmAndPublishPlan = useCallback(async () => {
    if (!canModifyPlans || !publishPreview || isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    setSaveToast('');

    try {
      const apiPayload = {
        name: publishPreview.payload.name,
        plan_code: publishPreview.payload.plan_code,
        amount_cents: publishPreview.payload.amount_cents,
        currency: publishPreview.payload.currency,
        billing_interval: publishPreview.payload.billing_interval,
        is_active: publishPreview.payload.is_active,
        status: publishPreview.payload.status,
        ...(publishPreview.payload.change_reason
          ? { change_reason: publishPreview.payload.change_reason }
          : {}),
      };

      if (publishPreview.isNew) {
        await adminPlansService.createPlan(apiPayload);
      } else {
        await adminPlansService.updatePlan(publishPreview.editingPlanId, apiPayload);
      }

      setSaveToast(
        `${publishPreview.payload.name} (${publishPreview.payload.plan_code}) published and logged. Changes apply to future subscription operations.`
      );
      setPublishPreview(null);
      setEditorOpen(false);
      setEditingPlan(null);
      await loadConfiguration({ isManualRefresh: true });
    } catch (err) {
      setPublishPreview(null);
      setSaveError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to save plan configuration',
        message:
          err?.message ||
          'The administration server could not persist this plan change. Existing catalog pricing was not modified.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsSaving(false);
    }
  }, [canModifyPlans, publishPreview, isSaving, loadConfiguration]);

  return {
    canModifyPlans,
    plans,
    history,
    isLoading,
    isRefreshing,
    loadError,
    editorOpen,
    editingPlan,
    formValues,
    formErrors,
    publishPreview,
    isSaving,
    saveToast,
    saveError,
    openCreateEditor,
    openEditEditor,
    closeEditor,
    handleFieldChange,
    requestPublishConfirmation,
    cancelPublishConfirmation,
    confirmAndPublishPlan,
    dismissToast: () => setSaveToast(''),
    reloadConfiguration: () => loadConfiguration({ isManualRefresh: false }),
    refreshConfiguration: () => loadConfiguration({ isManualRefresh: true }),
  };
}
