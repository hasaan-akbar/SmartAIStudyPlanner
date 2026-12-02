import assert from 'node:assert/strict';
import test from 'node:test';
import { adminAuditLogService } from '../../features/admin/services/adminAuditLogService.js';
import {
  applyClientAuditFilterAndPagination,
  normalizeAuditLogsResponse,
  normalizeAuditRecord,
  sanitizeAuditText,
} from '../../features/admin/validations/adminAuditLogUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeAuditLogsResponse parses immutable audit records, actors, timestamps, and pagination', () => {
  const result = normalizeAuditLogsResponse({
    data: {
      actors: ['Elena Vance', 'Marcus Chen'],
      records: [
        {
          audit_id: 'aud_77490',
          created_at: '2026-11-27T01:18:04Z',
          actor_name: 'Elena Vance',
          actor_id: 'adm_01',
          action: 'Account Suspended',
          target_type: 'user_account',
          target_ref: 'usr_88412',
          reason: 'Automated quota abuse (SEC-4092)',
          state_transition: 'Transition: account_status "Active" -> "Suspended".',
          integrity_hash: 'sha256:9f82a10c',
        },
        {
          audit_id: 'aud_77485',
          created_at: '2026-11-26T22:40:19Z',
          actor_name: 'Marcus Chen',
          actor_id: 'adm_04',
          action: 'Webhook Key Rotated',
          target_type: 'security_policy',
          target_ref: 'billing_prod',
          reason: 'Scheduled 90-day key rotation',
        },
      ],
      pagination: {
        page: 1,
        pageSize: 10,
        totalItems: 4128,
        totalPages: 413,
      },
    },
  });

  assert.equal(result.isServerPaginated, true);
  assert.equal(result.pagination.totalItems, 4128);
  assert.equal(result.serverActors.length, 2);
  assert.equal(result.records.length, 2);
  assert.equal(result.records[0].timestampUtc, 'Nov 27, 01:18:04');
  assert.equal(result.records[0].fullTimestampUtc, 'Nov 27, 2026 · 01:18:04');
  assert.equal(result.records[0].targetType, 'User Account');
  assert.equal(result.records[0].integrityHash, 'sha256:9f82a10c');
  assert.equal(Object.isFrozen(result.records[0]), true);

  assert.equal(normalizeAuditLogsResponse({ data: {} }), null);
  assert.equal(normalizeAuditLogsResponse(null), null);
});

test('adminAuditLogService is strictly read-only and exposes no edit or delete methods', () => {
  assert.equal(Object.isFrozen(adminAuditLogService), true);
  assert.equal(typeof adminAuditLogService.fetchAuditLogs, 'function');
  assert.equal(typeof adminAuditLogService.fetchAuditRecordDetail, 'function');
  assert.equal('deleteAuditLog' in adminAuditLogService, false);
  assert.equal('updateAuditLog' in adminAuditLogService, false);
  assert.equal('clearAuditLogs' in adminAuditLogService, false);
});

test('sanitizeAuditText and normalizeAuditRecord redact any leaked secrets or tokens', () => {
  const rec = normalizeAuditRecord({
    id: 'aud_999',
    action: 'Key Rotated',
    reason: 'Rotated whsec_9988776655 with Bearer eyJhbGci.payload.sig',
    detail: 'password=supersecret api_key=sk-proj-1234567890abcdef',
  });

  assert.equal(rec.reason.includes('whsec_'), false);
  assert.equal(rec.reason.includes('eyJhbGci'), false);
  assert.equal(rec.detail.includes('supersecret'), false);
  assert.equal(rec.detail.includes('sk-proj-'), false);
  assert.ok(sanitizeAuditText('secret: mytoken123').includes('[redacted-secret]'));
});

test('applyClientAuditFilterAndPagination filters by search, target type, actor, and handles 403 errors', () => {
  const records = [
    {
      id: 'aud_1',
      actorName: 'Elena Vance',
      actorId: 'adm_01',
      action: 'Account Suspended',
      targetType: 'User Account',
      targetRef: 'usr_88412',
      reason: 'Quota abuse',
    },
    {
      id: 'aud_2',
      actorName: 'Marcus Chen',
      actorId: 'adm_04',
      action: 'Plan Deactivated',
      targetType: 'Subscription Plan',
      targetRef: 'plan_legacy_semester',
      reason: 'Retired SKU',
    },
  ];

  const byActor = applyClientAuditFilterAndPagination(records, { actor: 'Marcus Chen' });
  assert.equal(byActor.records.length, 1);
  assert.equal(byActor.records[0].id, 'aud_2');

  const bySearch = applyClientAuditFilterAndPagination(records, {
    search: 'usr_88412',
    targetType: 'User Account',
  });
  assert.equal(bySearch.records.length, 1);
  assert.equal(bySearch.records[0].id, 'aud_1');

  const err403 = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(err403.code, 'ADMIN_ACCESS_DENIED');
});
