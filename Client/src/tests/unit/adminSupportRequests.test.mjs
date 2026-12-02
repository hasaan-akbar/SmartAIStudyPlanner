import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_PRIMARY_NAV } from '../../app/constants/navigation.js';
import { ADMIN_ROUTES } from '../../app/constants/routes.js';
import {
  applyClientSupportFilterAndPagination,
  normalizeAdminSupportResponse,
  normalizeSupportCategory,
  validateSupportTriageUpdate,
} from '../../features/admin/validations/adminSupportUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeAdminSupportResponse parses student-submitted support tickets, shared categories, counts, and pagination', () => {
  const result = normalizeAdminSupportResponse({
    data: {
      summary: {
        open_count: 2,
        in_progress_count: 2,
        resolved_7d: 1,
      },
      requests: [
        {
          id: 'req_1',
          ticket_id: 'SUP-2041',
          user_id: 'usr_87155',
          full_name: 'Liam OConnor',
          email: 'l.oconnor@bayview.edu',
          category: 'subscription',
          subject: 'Duplicate checkout charge pending confirmation',
          message: 'I refreshed checkout while verifying.',
          status: 'OPEN',
          created_at: '2026-11-27T10:00:00Z',
        },
        {
          id: 'req_2',
          ticket_id: 'SUP-2035',
          user_id: 'usr_87903',
          email: 'amina.patel@northstate.edu',
          category: 'Account & Access',
          subject: 'Unable to update university email address',
          message: 'Graduated and need email change.',
          status: 'IN_PROGRESS',
          assigned_to: 'Elena Vance',
          created_at: '2026-11-26T12:00:00Z',
        },
      ],
      pagination: {
        page: 1,
        pageSize: 10,
        totalItems: 5,
        totalPages: 1,
      },
    },
  });

  assert.equal(result.summary.openCount, 2);
  assert.equal(result.summary.inProgressCount, 2);
  assert.equal(result.summary.resolved7dCount, 1);
  assert.equal(result.tickets.length, 2);
  assert.equal(result.tickets[0].categoryCode, 'subscription');
  assert.equal(result.tickets[0].categoryLabel, 'Subscriptions & Billing');
  assert.equal(result.tickets[0].status, 'Open');
  assert.equal(result.tickets[1].categoryCode, 'account');
  assert.equal(result.tickets[1].categoryLabel, 'Account & Login');
  assert.equal(result.tickets[1].status, 'In Progress');
  assert.equal(result.tickets[1].assignedTo, 'Elena Vance');

  assert.equal(normalizeAdminSupportResponse({ data: {} }), null);
  assert.equal(normalizeAdminSupportResponse(null), null);
});

test('normalizeSupportCategory aligns student category codes and admin labels consistently', () => {
  assert.deepEqual(normalizeSupportCategory('planner'), {
    code: 'planner',
    label: 'Study Planner & AI Suggestions',
  });
  assert.deepEqual(normalizeSupportCategory('Bug Report'), {
    code: 'technical',
    label: 'Technical Issue',
  });
});

test('validateSupportTriageUpdate requires audit note when resolving or reopening resolved tickets', () => {
  // Moving Open -> In Progress allows optional triage note
  const toProgress = validateSupportTriageUpdate({
    currentStatus: 'Open',
    nextStatus: 'In Progress',
    triageNote: '',
  });
  assert.equal(toProgress.isValid, true);
  assert.equal(toProgress.payload.status, 'IN_PROGRESS');

  // Resolving requires brief verification/resolution note
  const resolveWithoutNote = validateSupportTriageUpdate({
    currentStatus: 'In Progress',
    nextStatus: 'Resolved',
    triageNote: '   ',
  });
  assert.equal(resolveWithoutNote.isValid, false);

  const resolveWithNote = validateSupportTriageUpdate({
    currentStatus: 'In Progress',
    nextStatus: 'Resolved',
    triageNote: 'Verified single charge in Stripe ledger and emailed receipt guidance.',
  });
  assert.equal(resolveWithNote.isValid, true);
  assert.equal(resolveWithNote.payload.status, 'RESOLVED');
  assert.ok(resolveWithNote.payload.triage_note.includes('Stripe'));

  // Re-opening a Resolved ticket also requires audit reason
  const reopenWithoutNote = validateSupportTriageUpdate({
    currentStatus: 'Resolved',
    nextStatus: 'Open',
    triageNote: '',
  });
  assert.equal(reopenWithoutNote.isValid, false);
});

test('applyClientSupportFilterAndPagination filters tickets and ADMIN_PRIMARY_NAV registers Support Requests', () => {
  const tickets = [
    {
      id: '1',
      ticketId: 'SUP-2041',
      userReferenceLabel: 'usr_87155 · l.oconnor@bayview.edu',
      subject: 'Duplicate checkout charge',
      status: 'Open',
      categoryCode: 'subscription',
      categoryLabel: 'Subscriptions & Billing',
    },
    {
      id: '2',
      ticketId: 'SUP-2039',
      userReferenceLabel: 'usr_90214 · elena@uni.edu',
      subject: 'AI plan timeout',
      status: 'In Progress',
      categoryCode: 'planner',
      categoryLabel: 'Study Planner & AI Suggestions',
    },
  ];

  const filtered = applyClientSupportFilterAndPagination(tickets, {
    search: 'SUP-2039',
    status: 'In Progress',
    category: 'planner',
  });
  assert.equal(filtered.tickets.length, 1);
  assert.equal(filtered.tickets[0].ticketId, 'SUP-2039');

  const navItem = ADMIN_PRIMARY_NAV.find((item) => item.key === 'support');
  assert.ok(navItem);
  assert.equal(navItem.to, ADMIN_ROUTES.SUPPORT);

  const err403 = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(err403.code, 'ADMIN_ACCESS_DENIED');
});
