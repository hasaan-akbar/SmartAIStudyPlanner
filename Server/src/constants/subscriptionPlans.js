/**
 * Subscription plan codes, lifecycle states, and entitlement feature keys (SRS §8).
 *
 * IMPORTANT: Authoritative pricing, billing intervals, and numeric quotas live in
 * the MySQL `subscription_plans` and `feature_entitlements` tables (SRS §8 / Appendix B).
 * Default values below exist strictly as typed fallback constants for initialization.
 */
export const PLAN_CODES = Object.freeze({
  FREE: 'free',
  PREMIUM_MONTHLY: 'premium_monthly',
  PREMIUM_ANNUAL: 'premium_annual',
});

export const BILLING_CYCLES = Object.freeze({
  MONTHLY: 'monthly',
  ANNUAL: 'annual',
});

/**
 * SRS §8.2 Subscription Lifecycle State Machine.
 */
export const SUBSCRIPTION_STATUSES = Object.freeze({
  FREE: 'FREE',
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  PAST_DUE: 'PAST_DUE',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  SUSPENDED: 'SUSPENDED',
  REFUNDED: 'REFUNDED',
});

/**
 * Entitlement keys evaluated server-side by checkEntitlement middleware.
 */
export const FEATURE_KEYS = Object.freeze({
  MAX_ACTIVE_SUBJECTS: 'max_active_subjects',
  MAX_ACTIVE_TASKS: 'max_active_tasks',
  AI_PLAN_GENERATION: 'ai_plan_generation',
  AI_STUDY_ASSISTANT: 'ai_study_assistant',
  EXTENDED_PLAN_HISTORY: 'extended_plan_history',
  ADVANCED_ANALYTICS: 'advanced_analytics',
  CUSTOM_REMINDERS: 'custom_reminders',
  SCHEDULE_EXPORT: 'schedule_export',
});

export const QUOTA_PERIODS = Object.freeze({
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  LIFETIME: 'lifetime',
});

export const DEFAULT_PLAN_DEFINITIONS = Object.freeze({
  [PLAN_CODES.FREE]: Object.freeze({
    code: PLAN_CODES.FREE,
    name: 'Free',
    billingInterval: BILLING_CYCLES.MONTHLY,
    currency: 'USD',
    price: 0,
    isActive: true,
  }),
  [PLAN_CODES.PREMIUM_MONTHLY]: Object.freeze({
    code: PLAN_CODES.PREMIUM_MONTHLY,
    name: 'Premium Monthly',
    billingInterval: BILLING_CYCLES.MONTHLY,
    currency: 'USD',
    price: 9.0,
    isActive: true,
  }),
  [PLAN_CODES.PREMIUM_ANNUAL]: Object.freeze({
    code: PLAN_CODES.PREMIUM_ANNUAL,
    name: 'Premium Annual',
    billingInterval: BILLING_CYCLES.ANNUAL,
    currency: 'USD',
    price: 79.0,
    isActive: true,
  }),
});

export default PLAN_CODES;
