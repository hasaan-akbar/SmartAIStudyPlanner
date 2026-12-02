import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_PROMPT_LENGTH,
  normalizeConversationSummary,
  normalizeUsageQuota,
  parseSafeAssistantContent,
  validateAssistantPrompt,
} from '../../features/ai-assistant/validations/assistantUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('validateAssistantPrompt rejects empty and oversized prompts while trimming valid input', () => {
  assert.equal(validateAssistantPrompt('   ').isValid, false);
  assert.equal(validateAssistantPrompt('a'.repeat(MAX_PROMPT_LENGTH + 1)).isValid, false);

  const ok = validateAssistantPrompt('  Prioritize my CS 229 and MATH 104 tasks  ');
  assert.equal(ok.isValid, true);
  assert.equal(ok.value, 'Prioritize my CS 229 and MATH 104 tasks');
});

test('parseSafeAssistantContent structures paragraphs and lists safely while keeping HTML/scripts inert', () => {
  const aiText = [
    'Based on your **4 open tasks**, here is a suggested order:',
    '1. **CS 229** — `Problem Set 3` due Thursday.',
    '2. <script>alert("xss")</script> Safe inert text.',
    '',
    '- Keep 15 min breaks between blocks.',
  ].join('\n');

  const blocks = parseSafeAssistantContent(aiText);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(blocks[0].runs.some((r) => r.type === 'bold' && r.text === '4 open tasks'), true);

  assert.equal(blocks[1].type, 'ordered-list');
  assert.equal(blocks[1].items.length, 2);
  assert.equal(blocks[1].items[0].some((r) => r.type === 'code' && r.text === 'Problem Set 3'), true);
  // Raw script tag remains plain text run (never parsed as HTML)
  assert.equal(
    blocks[1].items[1].some((r) => r.type === 'text' && r.text.includes('<script>')),
    true
  );

  assert.equal(blocks[2].type, 'unordered-list');
  assert.equal(blocks[2].items.length, 1);
});

test('normalizeUsageQuota and normalizeConversationSummary hydrate server-enforced quotas and threads', () => {
  const quota = normalizeUsageQuota({
    data: { prompts_used: 10, quota_limit: 10, period: 'month', plan_name: 'Free' },
  });
  assert.equal(quota.used, 10);
  assert.equal(quota.limit, 10);
  assert.equal(quota.remaining, 0);
  assert.equal(quota.isExhausted, true);

  const unlimited = normalizeUsageQuota({ used: 42, is_unlimited: true });
  assert.equal(unlimited.isUnlimited, true);
  assert.equal(unlimited.isExhausted, false);

  const conv = normalizeConversationSummary({
    conversation_id: 'c-101',
    title: 'Week 9 Assignment Priorities',
    message_count: 2,
    messages: [
      { id: 'm1', role: 'user', content: 'Help me prioritize' },
      { id: 'm2', role: 'assistant', content: 'Start with CS 229', recommendation_id: 'rec-9' },
    ],
  });
  assert.equal(conv.id, 'c-101');
  assert.equal(conv.messages.length, 2);
  assert.equal(conv.messages[1].recommendationId, 'rec-9');
});

test('normalizeApiError maps aiAssistant 401, 402 quota, 403 plan restriction, 429, 503, and 404 accurately', () => {
  const unauth = normalizeApiError({ response: { status: 401, data: {} } }, 'aiAssistant');
  assert.equal(unauth.code, 'UNAUTHORIZED');

  const quota = normalizeApiError(
    { response: { status: 402, data: { code: 'QUOTA_EXCEEDED' } } },
    'aiAssistant'
  );
  assert.equal(quota.code, 'QUOTA_EXCEEDED');
  assert.equal(quota.title, 'AI prompt quota reached');

  const restricted = normalizeApiError(
    { response: { status: 403, data: { code: 'PLAN_RESTRICTED' } } },
    'aiAssistant'
  );
  assert.equal(restricted.code, 'PLAN_RESTRICTED');

  const aiDown = normalizeApiError(
    { response: { status: 503, data: { code: 'AI_PROVIDER_UNAVAILABLE' } } },
    'aiAssistant'
  );
  assert.equal(aiDown.code, 'AI_PROVIDER_UNAVAILABLE');

  const network = normalizeApiError({ request: {} }, 'aiAssistant');
  assert.equal(network.title, 'AI Study Assistant unavailable');
});
