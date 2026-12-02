import { formatCurrencyAmount } from '../../../app/constants/plans.js';
import { formatBillingDate } from './subscriptionUtils.js';

/**
 * Pure Manage Renewal & Cancel Subscription helpers (Screen 47).
 * Reflects strictly server-confirmed subscription statuses, renewal schedules,
 * cancellation reason validation, and entitlement impact messaging.
 */

export const CANCELLATION_REASON_OPTIONS = [
  { value: '', label: 'Prefer not to say' },
  { value: 'semester_ended', label: 'Semester or exam period ended' },
  { value: 'free_enough', label: 'Free plan meets my current needs' },
  { value: 'cost', label: 'Cost / budget' },
  { value: 'other', label: 'Other' },
];

export const VALID_CANCELLATION_REASON_VALUES = CANCELLATION_REASON_OPTIONS.map((o) => o.value);
export const MAX_CANCELLATION_FEEDBACK_LENGTH = 300;

/**
 * Validates and builds the payload sent to POST /api/v1/subscriptions/cancel.
 */
export function validateCancellationRequest({
  reason = '',
  feedback = '',
  requireReason = false,
} = {}) {
  const normalizedReason = String(reason ?? '').trim();
  const normalizedFeedback = String(feedback ?? '').trim();
  const errors = {};

  if (normalizedReason && !VALID_CANCELLATION_REASON_VALUES.includes(normalizedReason)) {
    errors.reason = 'Please select a supported cancellation reason.';
  } else if (requireReason && !normalizedReason) {
    errors.reason = 'Please select a reason before cancelling auto-renewal.';
  }

  if (normalizedFeedback.length > MAX_CANCELLATION_FEEDBACK_LENGTH) {
    errors.feedback = `Additional notes must be ${MAX_CANCELLATION_FEEDBACK_LENGTH} characters or fewer.`;
  }

  const payload = {};
  if (normalizedReason) {
    payload.reason = normalizedReason;
  }
  if (normalizedFeedback) {
    payload.feedback = normalizedFeedback;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    payload,
  };
}

/**
 * Resolves exact Stitch Screen 47 renewal card presentation from backend subscription state.
 */
export function getRenewalManagementPresentation(subscription) {
  const status = subscription?.status || 'FREE';
  const planTitle =
    subscription?.planName ||
    (status === 'FREE'
      ? 'Free — Core Academic Workspace'
      : status === 'EXPIRED'
        ? 'Free — Core Academic Workspace (Former Premium)'
        : 'Premium — Expanded AI & Analytics');

  const paidThroughDate = formatBillingDate(
    subscription?.renewalDate,
    status === 'FREE'
      ? 'No expiration'
      : status === 'PENDING'
        ? 'Set upon verification'
        : 'End of current billing period'
  );

  const hasExactDate = Boolean(subscription?.renewalDate);
  const chargeAmountLabel =
    typeof subscription?.amountCents === 'number' && subscription.amountCents > 0
      ? formatCurrencyAmount(subscription.amountCents, subscription.currency || 'USD')
      : null;
  const intervalSuffix =
    subscription?.billingInterval &&
    subscription.billingInterval !== 'None' &&
    subscription.billingInterval !== 'Not specified'
      ? subscription.billingInterval
      : null;

  const formatScheduledCharge = () => {
    if (!hasExactDate) {
      return chargeAmountLabel
        ? `${chargeAmountLabel}${intervalSuffix ? ` (${intervalSuffix})` : ''}`
        : 'Scheduled per billing cycle';
    }
    if (chargeAmountLabel) {
      return `${paidThroughDate} (${chargeAmountLabel}${intervalSuffix ? ` · ${intervalSuffix}` : ''})`;
    }
    return intervalSuffix ? `${paidThroughDate} (${intervalSuffix})` : paidThroughDate;
  };

  if (status === 'ACTIVE') {
    const willAutoRenew = subscription?.autoRenew !== false;
    return {
      status,
      planTitle,
      paidThroughDate,
      badgeClass: willAutoRenew
        ? 'bg-soft-green text-on-soft-green'
        : 'bg-surface-subtle text-primary-navy',
      badgeIcon: willAutoRenew ? 'autorenew' : 'event_busy',
      badgeText: willAutoRenew ? 'Auto-Renewal Enabled' : 'Non-Renewing Term',
      renewalStatusText: willAutoRenew
        ? 'Active (renews automatically)'
        : hasExactDate
          ? `Active (ends ${paidThroughDate})`
          : 'Active (will not auto-renew)',
      renewalStatusClass: willAutoRenew ? 'text-on-soft-green' : 'text-primary-navy',
      nextChargeText: willAutoRenew ? formatScheduledCharge() : 'None — will not renew',
      accessTitle: 'Access remains available through your paid-through date',
      accessDescription: hasExactDate
        ? `If you cancel renewal, your Premium features remain fully active until ${paidThroughDate}. No further charges will be made, and after that date your workspace will revert to the Free plan with all subjects, tasks, and study history preserved.`
        : 'If you cancel renewal, your Premium features remain fully active through the end of your current paid period. No further charges will be made, and afterward your workspace reverts to the Free plan with all study data preserved.',
      canCancel: Boolean(subscription?.capabilities?.canCancel ?? willAutoRenew),
      canResume: false,
      canUpdatePayment: Boolean(subscription?.capabilities?.canManagePayment),
      actionMode: subscription?.capabilities?.canCancel ?? willAutoRenew ? 'cancel' : 'none',
    };
  }

  if (status === 'CANCELLED') {
    return {
      status,
      planTitle,
      paidThroughDate,
      badgeClass: 'bg-surface-subtle text-primary-navy',
      badgeIcon: 'event_busy',
      badgeText: 'Renewal Cancelled',
      renewalStatusText: hasExactDate ? `Cancelled (ends ${paidThroughDate})` : 'Cancelled (ending at period end)',
      renewalStatusClass: 'text-primary-navy',
      nextChargeText: 'None — will not renew',
      accessTitle: 'Access remains available through your paid-through date',
      accessDescription: hasExactDate
        ? `Auto-renewal is turned off. Your Premium features remain fully active until ${paidThroughDate}. No further charges will be made, and after that date your workspace will revert to the Free plan with all subjects, tasks, and study history preserved.`
        : 'Auto-renewal is turned off. Your Premium features remain active through the end of your paid period, after which your workspace reverts to the Free plan with all study data preserved.',
      canCancel: false,
      canResume: Boolean(subscription?.capabilities?.canResume ?? true),
      canUpdatePayment: false,
      actionMode: subscription?.capabilities?.canResume ?? true ? 'reactivate' : 'none',
    };
  }

  if (status === 'PAST_DUE') {
    return {
      status,
      planTitle,
      paidThroughDate,
      badgeClass: 'bg-soft-amber text-on-soft-amber',
      badgeIcon: 'warning',
      badgeText: 'Renewal Past Due',
      renewalStatusText: 'Past due (renewal payment failed)',
      renewalStatusClass: 'text-warning',
      nextChargeText: chargeAmountLabel ? `Retry pending (${chargeAmountLabel})` : 'Payment retry pending',
      accessTitle: 'Update payment method or cancel renewal before expiration',
      accessDescription:
        'Your latest renewal payment could not be collected. Update your payment method via our hosted billing portal to keep Premium uninterrupted, or cancel renewal to let the workspace revert cleanly to Free without losing your study data.',
      canCancel: Boolean(subscription?.capabilities?.canCancel ?? true),
      canResume: false,
      canUpdatePayment: true,
      actionMode: 'past_due',
    };
  }

  if (status === 'PENDING') {
    return {
      status,
      planTitle,
      paidThroughDate,
      badgeClass: 'bg-soft-amber text-on-soft-amber',
      badgeIcon: 'hourglass_top',
      badgeText: 'Verification Pending',
      renewalStatusText: 'Pending payment verification',
      renewalStatusClass: 'text-warning',
      nextChargeText: 'Awaiting provider confirmation',
      accessTitle: 'Renewal controls unlock once payment verification completes',
      accessDescription:
        'Your checkout transaction is awaiting server-side confirmation from the payment provider. Core Free workspace features remain available until Premium activates.',
      canCancel: false,
      canResume: false,
      canUpdatePayment: false,
      actionMode: 'pending',
    };
  }

  if (status === 'SUSPENDED') {
    return {
      status,
      planTitle,
      paidThroughDate,
      badgeClass: 'bg-soft-red text-on-soft-red',
      badgeIcon: 'block',
      badgeText: 'Subscription Suspended',
      renewalStatusText: 'Suspended (under billing review)',
      renewalStatusClass: 'text-error',
      nextChargeText: 'Paused under review',
      accessTitle: 'Self-service renewal controls are paused during review',
      accessDescription:
        'Premium entitlements are temporarily paused due to an unresolved billing dispute or compliance review. Contact support to resolve account billing status; your study data remains safe.',
      canCancel: false,
      canResume: false,
      canUpdatePayment: false,
      actionMode: 'suspended',
    };
  }

  // FREE or EXPIRED
  const isExpired = status === 'EXPIRED';
  return {
    status,
    planTitle,
    paidThroughDate: isExpired ? paidThroughDate : 'No expiration',
    badgeClass: isExpired
      ? 'bg-surface-subtle text-text-secondary'
      : 'bg-surface-subtle text-primary-navy',
    badgeIcon: isExpired ? 'schedule' : 'check_circle',
    badgeText: isExpired ? 'Subscription Expired' : 'Free Plan Active',
    renewalStatusText: isExpired ? 'Expired (reverted to Free)' : 'Free (no recurring renewal)',
    renewalStatusClass: 'text-primary-navy',
    nextChargeText: 'None',
    accessTitle: isExpired
      ? 'Your previous Premium term has ended'
      : 'No recurring subscription is active on this account',
    accessDescription: isExpired
      ? 'Your workspace is currently on the Free plan with all subjects, tasks, and study history preserved. You can upgrade again anytime to restore expanded AI planning and analytics.'
      : 'You are using the Core Academic Workspace at no cost, so there are no scheduled renewals to cancel. Upgrade anytime if you want expanded AI planning and analytics.',
    canCancel: false,
    canResume: false,
    canUpdatePayment: false,
    actionMode: 'upgrade',
  };
}
