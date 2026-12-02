import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_AUDIT_REASON_LENGTH,
  applyClientUsersFilterAndPagination,
  normalizeAdminUserRecord,
  normalizeAdminUsersResponse,
  validateAdminActionReason,
} from '../../features/admin/validations/adminUsersUtils.js';

test('normalizeAdminUserRecord whitelists directory fields and never retains sensitive credentials or tokens', () => {
  const user = normalizeAdminUserRecord({
    id: 'usr_90214',
    full_name: 'Elena Sato',
    email: 'elena.sato@university.edu',
    created_at: '2026-09-04T00:00:00Z',
    account_status: 'active',
    subscription_status: 'past_due',
    role: 'student',
    password_hash: '$2b$12$secret',
    mfa_secret: 'JBSWY3DPEHPK3PXP',
    refresh_token: 'rt_live_secret_token',
    access_token: 'eyJhbGciOi...',
    card_number: '4111111111114242',
  });

  assert.equal(user.id, 'usr_90214');
  assert.equal(user.name, 'Elena Sato');
  assert.equal(user.email, 'elena.sato@university.edu');
  assert.equal(user.registeredLabel, 'Sep 04, 2026');
  assert.equal(user.accountStatus, 'ACTIVE');
  assert.equal(user.subscriptionState, 'PAST_DUE');

  // Sensitive fields must never exist on normalized record
  assert.equal('password_hash' in user, false);
  assert.equal('mfa_secret' in user, false);
  assert.equal('refresh_token' in user, false);
  assert.equal('access_token' in user, false);
  assert.equal('card_number' in user, false);
});

test('normalizeAdminUsersResponse handles server-paginated and client-fallback envelopes', () => {
  const serverPaged = normalizeAdminUsersResponse({
    data: {
      users: [
        { id: 'usr_1', name: 'Amina Patel', email: 'amina@edu.org', status: 'active', subscription: 'premium' },
      ],
      pagination: {
        page: 2,
        page_size: 10,
        total_items: 42,
        total_pages: 5,
      },
    },
  });

  assert.equal(serverPaged.isServerPaginated, true);
  assert.equal(serverPaged.users.length, 1);
  assert.deepEqual(serverPaged.pagination, {
    page: 2,
    pageSize: 10,
    totalItems: 42,
    totalPages: 5,
  });

  const arrayEnvelope = normalizeAdminUsersResponse([
    { id: 'usr_1', name: 'Elena Sato', email: 'elena@edu.org', status: 'active', subscription: 'free' },
    { id: 'usr_2', name: 'Marcus Thorne', email: 'marcus@edu.org', status: 'suspended', subscription: 'free' },
    { id: 'usr_3', name: 'Amina Patel', email: 'amina@edu.org', status: 'active', subscription: 'premium' },
  ]);
  assert.equal(arrayEnvelope.isServerPaginated, false);

  const filtered = applyClientUsersFilterAndPagination(arrayEnvelope.users, {
    searchQuery: 'amina',
    statusFilter: 'ACTIVE',
    subscriptionFilter: 'PREMIUM',
    page: 1,
    pageSize: 10,
  });
  assert.equal(filtered.items.length, 1);
  assert.equal(filtered.items[0].id, 'usr_3');
});

test('validateAdminActionReason enforces audit reason for suspend and allows optional note for reactivate', () => {
  const missingSuspend = validateAdminActionReason({ actionType: 'suspend', reason: 'no' });
  assert.equal(missingSuspend.isValid, false);
  assert.ok(missingSuspend.error);

  const validSuspend = validateAdminActionReason({
    actionType: 'suspend',
    reason: '  Abuse policy hold #442  ',
  });
  assert.equal(validSuspend.isValid, true);
  assert.equal(validSuspend.reason, 'Abuse policy hold #442');

  const emptyReactivate = validateAdminActionReason({ actionType: 'reactivate', reason: '' });
  assert.equal(emptyReactivate.isValid, true);

  const tooLong = validateAdminActionReason({
    actionType: 'reactivate',
    reason: 'x'.repeat(MAX_AUDIT_REASON_LENGTH + 1),
  });
  assert.equal(tooLong.isValid, false);
});
