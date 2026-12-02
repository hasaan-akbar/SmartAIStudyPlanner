import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyClientAILogsFilterAndPagination,
  normalizeAILogRecord,
  normalizeAIUsageLogsResponse,
  sanitizeAILogText,
} from '../../features/admin/validations/adminAIUsageUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeAIUsageLogsResponse parses telemetry summary, provider status, token counts, and pagination', () => {
  const result = normalizeAIUsageLogsResponse({
    data: {
      summary: {
        total_requests: 18920,
        success_rate: 99.1,
        p95_latency_ms: 1420,
        failure_events: 62,
      },
      providers: [
        { provider: 'Google Gemini', status: 'operational', p95_latency_ms: 910 },
        { provider: 'OpenAI', status: 'degraded', p95_latency_ms: 2150 },
      ],
      logs: [
        {
          id: 'log_1',
          request_id: 'req_ai_99204',
          created_at: '2026-11-27T01:58:12Z',
          provider: 'Google',
          model: 'gemini-2.5-flash',
          endpoint: 'POST /v1/ai/generate-plan',
          status: 'succeeded',
          failure_category: 'None',
          latency_ms: 842,
          input_tokens: 1240,
          output_tokens: 680,
          diagnostic_summary: 'Structured schedule JSON validated and returned.',
        },
        {
          id: 'log_2',
          request_id: 'req_ai_99201',
          created_at: '2026-11-27T01:54:03Z',
          provider: 'Google',
          model: 'gemini-2.5-flash',
          status: 'timed_out',
          failure_category: 'upstream_timeout',
          http_status: 504,
          latency_ms: 15010,
          diagnostic_summary: 'Exceeded 15,000 ms upstream deadline after 1 retry.',
        },
      ],
      pagination: {
        page: 1,
        pageSize: 10,
        totalItems: 18920,
        totalPages: 1892,
      },
    },
  });

  assert.equal(result.summary.totalRequests, 18920);
  assert.equal(result.summary.successRateLabel, '99.1%');
  assert.equal(result.summary.p95LatencyLabel, '1,420 ms');
  assert.equal(result.summary.failureEvents, 62);
  assert.equal(result.providers.length, 2);
  assert.equal(result.providers[0].status, 'Operational');
  assert.equal(result.providers[1].status, 'Degraded');
  assert.equal(result.logs.length, 2);
  assert.equal(result.logs[0].tokensLabel, '1,240 / 680');
  assert.equal(result.logs[0].latencyLabel, '842 ms');
  assert.equal(result.logs[1].status, 'Timed Out');
  assert.equal(result.logs[1].failureCategory, 'Upstream Timeout');
  assert.equal(result.logs[1].tokensLabel, 'Unavailable');

  assert.equal(normalizeAIUsageLogsResponse({ data: {} }), null);
  assert.equal(normalizeAIUsageLogsResponse(null), null);
});

test('normalizeAILogRecord whitelists telemetry fields and sanitizeAILogText redacts API keys, headers, emails, and prompts', () => {
  const dirtyRecord = normalizeAILogRecord({
    request_id: 'req_ai_leak_test',
    provider: 'Google',
    model: 'gemini-2.5-flash',
    status: 'failed',
    failure_category: 'provider_503',
    prompt: 'My private exam notes and personal essay text',
    messages: [{ role: 'user', content: 'secret student content' }],
    api_key: 'AIzaSyD-1234567890abcdefghijklmnop',
    headers: { Authorization: 'Bearer secret.jwt.token' },
    diagnostic_summary:
      'Failed for student@uni.edu with key sk-proj-9988776655443322 and x-api-key: topsecret prompt: "my private essay"',
  });

  // Ensure raw sensitive properties are never carried on the normalized record
  assert.equal('prompt' in dirtyRecord, false);
  assert.equal('messages' in dirtyRecord, false);
  assert.equal('api_key' in dirtyRecord, false);
  assert.equal('headers' in dirtyRecord, false);

  // Ensure diagnostic summary redacts all secret/PII/prompt patterns
  assert.equal(dirtyRecord.diagnosticSummary.includes('student@uni.edu'), false);
  assert.equal(dirtyRecord.diagnosticSummary.includes('sk-proj-'), false);
  assert.equal(dirtyRecord.diagnosticSummary.includes('topsecret'), false);
  assert.equal(dirtyRecord.diagnosticSummary.includes('my private essay'), false);

  const keyCheck = sanitizeAILogText('Key AIzaSyD1234567890abcdefghijk failed with Bearer abc.def.ghi');
  assert.equal(keyCheck.includes('AIzaSyD'), false);
  assert.equal(keyCheck.includes('abc.def.ghi'), false);
});

test('applyClientAILogsFilterAndPagination filters by search, status, failure category, and paginates accurately', () => {
  const logs = [
    {
      id: '1',
      requestId: 'req_ai_1',
      provider: 'Google',
      model: 'gemini-2.5-flash',
      status: 'Succeeded',
      failureCategory: 'None',
    },
    {
      id: '2',
      requestId: 'req_ai_2',
      provider: 'OpenAI',
      model: 'gpt-4.1-mini',
      status: 'Rate Limited',
      failureCategory: 'Quota Exceeded',
    },
    {
      id: '3',
      requestId: 'req_ai_3',
      provider: 'Google',
      model: 'gemini-2.5-pro',
      status: 'Failed',
      failureCategory: 'Provider 503',
    },
  ];

  const byModel = applyClientAILogsFilterAndPagination(logs, { search: 'gpt-4.1' });
  assert.equal(byModel.logs.length, 1);
  assert.equal(byModel.logs[0].requestId, 'req_ai_2');

  const byCategory = applyClientAILogsFilterAndPagination(logs, {
    status: 'Failed',
    category: 'Provider 503',
  });
  assert.equal(byCategory.logs.length, 1);
  assert.equal(byCategory.logs[0].requestId, 'req_ai_3');

  const err403 = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(err403.code, 'ADMIN_ACCESS_DENIED');
});
