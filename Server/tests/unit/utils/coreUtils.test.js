import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ApiError } from '../../../src/utils/ApiError.js';
import { hasTimeOverlap, isValidIanaTimezone, toMySqlUtcDateTime } from '../../../src/utils/dateUtils.js';
import { redactSensitiveData } from '../../../src/utils/logger.js';
import { validatePasswordStrength } from '../../../src/utils/passwordUtils.js';
import { generateOpaqueToken, hashToken, timingSafeCompare } from '../../../src/utils/tokenUtils.js';
import { validatePaginationQuery } from '../../../src/validators/common.validation.js';
import { planOptimizerService } from '../../../src/modules/planner/planOptimizer.service.js';
import { promptBuilderService } from '../../../src/modules/ai/promptBuilder.service.js';

describe('Backend Structural Initialization — Core Utilities', () => {
  it('constructs SRS-compliant ApiError instances', () => {
    const err = ApiError.notImplemented('Pending implementation');
    assert.equal(err.statusCode, HTTP_STATUS.NOT_IMPLEMENTED);
    assert.equal(err.code, ERROR_CODES.NOT_IMPLEMENTED);
    assert.equal(err.isOperational, true);
  });

  it('redacts sensitive secrets recursively in structured logs', () => {
    const sanitized = redactSensitiveData({
      user: 'student@example.com',
      password: 'PlaintextPassword1!',
      nested: { accessToken: 'jwt-value', apiKey: 'secret-key', safe: 'ok' },
    });
    assert.equal(sanitized.password, '[REDACTED]');
    assert.equal(sanitized.nested.accessToken, '[REDACTED]');
    assert.equal(sanitized.nested.apiKey, '[REDACTED]');
    assert.equal(sanitized.nested.safe, 'ok');
  });

  it('validates password strength and generates hashed opaque tokens', () => {
    assert.equal(validatePasswordStrength('weak').valid, false);
    assert.equal(validatePasswordStrength('StrongPass1').valid, true);

    const { rawToken, tokenHash } = generateOpaqueToken();
    assert.equal(tokenHash, hashToken(rawToken));
    assert.equal(timingSafeCompare(tokenHash, hashToken(rawToken)), true);
  });

  it('handles UTC formatting, IANA timezones, and interval overlap detection', () => {
    assert.equal(toMySqlUtcDateTime('2026-12-03T10:30:00.000Z'), '2026-12-03 10:30:00');
    assert.equal(isValidIanaTimezone('UTC'), true);
    assert.equal(isValidIanaTimezone('Invalid/Timezone'), false);
    assert.equal(
      hasTimeOverlap('2026-12-03T10:00:00Z', '2026-12-03T11:00:00Z', '2026-12-03T10:30:00Z', '2026-12-03T11:30:00Z'),
      true
    );
    assert.equal(
      hasTimeOverlap('2026-12-03T10:00:00Z', '2026-12-03T11:00:00Z', '2026-12-03T11:00:00Z', '2026-12-03T12:00:00Z'),
      false
    );
  });

  it('normalizes pagination params across limit, page_size, and pageSize conventions', () => {
    const result = validatePaginationQuery({ page: '2', page_size: '15', sortBy: 'due_at', sortOrder: 'asc' }, {
      allowedSortFields: ['due_at', 'priority'],
    });
    assert.deepEqual(result.errors, {});
    assert.equal(result.normalized.page, 2);
    assert.equal(result.normalized.limit, 15);
    assert.equal(result.normalized.sortOrder, 'asc');
  });

  it('minimizes AI prompt context and detects deterministic schedule overlaps', () => {
    const context = promptBuilderService.buildStudyPlanContext({
      subjects: [{ id: 1, name: 'Algorithms', difficulty: 'Intensive', target_minutes: 300, secretField: 'strip-me' }],
    });
    assert.equal(context.subjects[0].secretField, undefined);

    const check = planOptimizerService.validateDeterministicRules(
      [
        { starts_at: '2026-12-10T09:00:00Z', ends_at: '2026-12-10T10:00:00Z' },
        { starts_at: '2026-12-10T09:30:00Z', ends_at: '2026-12-10T10:30:00Z' },
      ],
      new Date('2026-12-03T00:00:00Z')
    );
    assert.equal(check.valid, false);
    assert.equal(check.conflicts.length, 1);
  });
});
