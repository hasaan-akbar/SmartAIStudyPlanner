import assert from 'node:assert/strict';
import test from 'node:test';
import {
  diffSystemSettings,
  normalizeSystemSettingsResponse,
  sanitizeSettingsText,
  validateSettingsAuditReason,
  validateSystemSettingsForm,
} from '../../features/admin/validations/adminSystemSettingsUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeSystemSettingsResponse extracts safe settings, read-only health telemetry, and strips env/db secrets', () => {
  const result = normalizeSystemSettingsResponse({
    data: {
      is_locked: false,
      settings: {
        platform_name: 'Smart AI Study Planner',
        support_email: 'support@smartstudyplanner.edu',
        system_timezone: 'UTC',
        maintenance_mode: false,
        ai_plan_generation_enabled: true,
        ai_study_assistant_enabled: true,
        public_registration_enabled: true,
        ai_timeout_ms: 15000,
        audit_retention_days: 365,
        admin_mfa_policy: 'ENFORCED',
        // Accidental private infrastructure fields must never leak into normalized settings
        DATABASE_URL: 'mysql://root:secretpass@localhost:3306/studyplanner',
        JWT_SECRET: 'super_secret_jwt_key',
        GEMINI_API_KEY: 'AIzaSyD1234567890abcdefghijk',
      },
      providers: [
        {
          name: 'AI Provider (Google Gemini)',
          status: 'operational',
          metric_label: 'P95 Latency: 1,420 ms',
          credential_state: 'API Key: Redacted',
        },
      ],
      system_health: {
        primary_database: 'Healthy · 14 ms',
        background_queue: 'Healthy · 3 pending',
        quota_cache: 'Healthy · Connected',
        last_check_at: '2026-11-27T02:13:00Z',
      },
      history: [
        {
          id: 'h_1',
          created_at: '2026-11-20T11:05:00Z',
          administrator: 'Marcus Chen',
          section: 'Operational Settings',
          change_note: 'Set AI timeout to 15,000 ms.',
        },
      ],
    },
  });

  assert.equal(result.isUninitialized, false);
  assert.equal(result.settings.platformName, 'Smart AI Study Planner');
  assert.equal(result.settings.maintenanceMode, 'Disabled');
  assert.equal(result.settings.aiTimeoutMs, '15000');
  assert.equal('DATABASE_URL' in result.settings, false);
  assert.equal('JWT_SECRET' in result.settings, false);
  assert.equal('GEMINI_API_KEY' in result.settings, false);
  assert.equal(result.providers.length, 1);
  assert.equal(result.systemHealth.lastCheckUtc, 'Nov 27, 02:13');
  assert.equal(result.history.length, 1);
  assert.equal(result.history[0].timestampUtc, 'Nov 20, 2026 · 11:05');

  const uninit = normalizeSystemSettingsResponse({ data: { initialized: false, settings: null } });
  assert.equal(uninit.isUninitialized, true);
  assert.equal(normalizeSystemSettingsResponse(null), null);
});

test('validateSystemSettingsForm enforces bounds on platform name, support email, AI timeout, and audit retention', () => {
  const invalid = validateSystemSettingsForm({
    platformName: 'AI',
    supportEmail: 'invalid-email',
    timezone: 'UTC',
    maintenanceMode: 'Disabled',
    aiTimeoutMs: '500',
    auditRetentionDays: '15',
    adminMfaPolicy: 'Enforced',
  });

  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.platformName);
  assert.ok(invalid.errors.supportEmail);
  assert.ok(invalid.errors.aiTimeoutMs);
  assert.ok(invalid.errors.auditRetentionDays);

  const valid = validateSystemSettingsForm({
    platformName: 'Smart AI Study Planner',
    supportEmail: 'support@smartstudyplanner.edu',
    timezone: 'UTC',
    maintenanceMode: 'Disabled',
    aiPlanGenerationEnabled: true,
    aiStudyAssistantEnabled: true,
    publicRegistrationEnabled: true,
    aiTimeoutMs: '15000',
    auditRetentionDays: '365',
    adminMfaPolicy: 'Enforced',
  });

  assert.equal(valid.isValid, true);
  assert.equal(valid.payload.ai_timeout_ms, 15000);
  assert.equal(valid.payload.audit_retention_days, 365);
  assert.equal(valid.payload.maintenance_mode, false);
});

test('diffSystemSettings flags high-impact changes and sanitizeSettingsText redacts DB URLs and env secrets', () => {
  const baseline = {
    platformName: 'Smart AI Study Planner',
    supportEmail: 'support@smartstudyplanner.edu',
    timezone: 'UTC',
    maintenanceMode: 'Disabled',
    aiPlanGenerationEnabled: true,
    aiStudyAssistantEnabled: true,
    publicRegistrationEnabled: true,
    aiTimeoutMs: '15000',
    auditRetentionDays: '365',
    adminMfaPolicy: 'Enforced',
  };

  const standardDiff = diffSystemSettings(baseline, {
    ...baseline,
    aiTimeoutMs: '20000',
  });
  assert.equal(standardDiff.diffs.length, 1);
  assert.equal(standardDiff.hasHighImpactChanges, false);

  const criticalDiff = diffSystemSettings(baseline, {
    ...baseline,
    maintenanceMode: 'Enabled',
    aiPlanGenerationEnabled: false,
  });
  assert.equal(criticalDiff.diffs.length, 2);
  assert.equal(criticalDiff.hasHighImpactChanges, true);

  assert.equal(validateSettingsAuditReason('   ').isValid, false);
  assert.equal(
    validateSettingsAuditReason('Scheduled MySQL index maintenance window.').isValid,
    true
  );

  const redacted = sanitizeSettingsText(
    'Failed with DB_PASSWORD=topsecret and mysql://admin:pw@db.internal/app'
  );
  assert.equal(redacted.includes('topsecret'), false);
  assert.equal(redacted.includes('mysql://'), false);

  const err403 = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(err403.code, 'ADMIN_ACCESS_DENIED');
});
