/**
 * Pure AI Study Assistant validation, safe content rendering parser,
 * and conversation/quota normalization utilities (Screen 32).
 * Never uses dangerouslySetInnerHTML or executes raw HTML/scripts from AI output.
 */

export const MAX_PROMPT_LENGTH = 2000;

export const SUGGESTED_ACADEMIC_PROMPTS = [
  "Help me prioritize this week's assignments.",
  'Explain how to prepare for my upcoming exams.',
  'Suggest improvements to my study routine.',
];

export function validateAssistantPrompt(rawText) {
  const trimmed = String(rawText ?? '').trim();
  if (!trimmed) {
    return { isValid: false, error: 'Enter a question or prompt before sending.' };
  }
  if (trimmed.length > MAX_PROMPT_LENGTH) {
    return {
      isValid: false,
      error: `Prompts must be ${MAX_PROMPT_LENGTH} characters or fewer (currently ${trimmed.length}).`,
    };
  }
  return { isValid: true, error: '', value: trimmed };
}

/**
 * Safely tokenizes inline **bold** and `code` spans into pure React-renderable descriptors.
 * Raw HTML tags like <script> remain inert plain text.
 */
export function parseSafeInlineRuns(text) {
  const source = String(text ?? '');
  const runs = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match = tokenRegex.exec(source);

  while (match !== null) {
    if (match.index > lastIndex) {
      runs.push({ type: 'text', text: source.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      runs.push({ type: 'bold', text: token.slice(2, -2) });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      runs.push({ type: 'code', text: token.slice(1, -1) });
    } else {
      runs.push({ type: 'text', text: token });
    }
    lastIndex = match.index + token.length;
    match = tokenRegex.exec(source);
  }

  if (lastIndex < source.length) {
    runs.push({ type: 'text', text: source.slice(lastIndex) });
  }
  return runs.length > 0 ? runs : [{ type: 'text', text: source }];
}

/**
 * Safely parses plain-text / lightweight-markdown AI responses into structured blocks
 * (paragraphs, ordered lists, unordered lists) without any HTML injection risk.
 */
export function parseSafeAssistantContent(rawContent) {
  const lines = String(rawContent ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n');

  const blocks = [];
  let currentList = null;
  let paragraphLines = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    blocks.push({
      type: 'paragraph',
      runs: parseSafeInlineRuns(paragraphLines.join(' ')),
    });
    paragraphLines = [];
  };

  const flushList = () => {
    if (!currentList) return;
    blocks.push(currentList);
    currentList = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const orderedMatch = /^\d+\.\s+(.+)$/.exec(line);
    if (orderedMatch) {
      flushParagraph();
      if (!currentList || currentList.type !== 'ordered-list') {
        flushList();
        currentList = { type: 'ordered-list', items: [] };
      }
      currentList.items.push(parseSafeInlineRuns(orderedMatch[1]));
      continue;
    }

    const bulletMatch = /^[-*•]\s+(.+)$/.exec(line);
    if (bulletMatch) {
      flushParagraph();
      if (!currentList || currentList.type !== 'unordered-list') {
        flushList();
        currentList = { type: 'unordered-list', items: [] };
      }
      currentList.items.push(parseSafeInlineRuns(bulletMatch[1]));
      continue;
    }

    flushList();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();

  return blocks;
}

export function normalizeAssistantMessage(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id ?? raw.message_id ?? raw.messageId ?? `msg-${idx}`;
  const rawRole = String(raw.role ?? raw.sender ?? 'assistant').trim().toLowerCase();
  const role = rawRole === 'user' || rawRole === 'student' ? 'user' : 'assistant';
  const content = String(raw.content ?? raw.text ?? raw.message ?? '').trim();
  if (!content && !raw.isStreaming) return null;

  const recId = raw.recommendation_id ?? raw.recommendationId ?? null;
  return {
    id: String(id),
    role,
    content,
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    recommendationId: recId !== null && recId !== undefined ? String(recId) : null,
    isStreaming: Boolean(raw.isStreaming),
  };
}

export function normalizeConversationSummary(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id ?? raw.conversation_id ?? raw.conversationId ?? null;
  if (id === null || id === undefined || String(id).trim() === '') return null;

  const messages = Array.isArray(raw.messages)
    ? raw.messages.map(normalizeAssistantMessage).filter(Boolean)
    : [];

  return {
    id: String(id),
    title: String(raw.title ?? raw.subject ?? `Conversation ${idx + 1}`).trim(),
    updatedAt: raw.updated_at ?? raw.updatedAt ?? raw.created_at ?? raw.createdAt ?? null,
    messageCount:
      Number(raw.message_count ?? raw.messageCount ?? messages.length) || messages.length,
    messages,
  };
}

export function normalizeUsageQuota(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.usage && typeof rawPayload.usage === 'object'
        ? rawPayload.usage
        : rawPayload.data && typeof rawPayload.data === 'object'
          ? rawPayload.data
          : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const used = Number(root.used ?? root.prompts_used ?? root.promptsUsed ?? 0);
  const rawLimit = root.limit ?? root.quota_limit ?? root.quotaLimit ?? root.max_prompts ?? null;
  const isUnlimited = Boolean(root.is_unlimited ?? root.isUnlimited ?? rawLimit === null);
  const limit = isUnlimited ? null : Math.max(0, Number(rawLimit) || 0);
  const remaining = isUnlimited
    ? null
    : Math.max(0, Number(root.remaining ?? (limit !== null ? limit - used : 0)));

  const planName = String(root.plan_name ?? root.planName ?? '').trim();
  const isPremium = Boolean(
    root.is_premium ?? root.isPremium ?? /premium|pro|plus|unlimited/i.test(planName)
  );

  return {
    used: Number.isNaN(used) ? 0 : Math.max(0, used),
    limit,
    remaining,
    isUnlimited,
    isExhausted: !isUnlimited && limit !== null && used >= limit,
    isRestricted: Boolean(root.is_restricted ?? root.isRestricted ?? root.locked),
    periodLabel: String(root.period ?? root.quota_period ?? 'month').trim(),
    planName,
    isPremium,
    featureKey: String(root.feature_key ?? root.featureKey ?? 'ai_generation').trim(),
    featureLabel: String(root.feature_label ?? root.featureLabel ?? '').trim(),
    unitLabel: String(root.unit_label ?? root.unitLabel ?? 'generations').trim(),
    resetAt: root.reset_at ?? root.resetAt ?? root.next_reset_at ?? root.nextResetAt ?? null,
    periodStart: root.period_start ?? root.periodStart ?? null,
    periodEnd: root.period_end ?? root.periodEnd ?? null,
  };
}

export function computeQuotaUsagePercent(usage) {
  if (!usage || usage.isUnlimited || !usage.limit || usage.limit <= 0) return 0;
  return Math.min(100, Math.round((usage.used / usage.limit) * 100));
}

export function formatResetDateTime(isoStr) {
  if (!isoStr) return null;
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return null;

  const dateLabel = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);

  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return {
    dateLabel,
    timeUtcLabel: `${hh}:${mm} UTC`,
  };
}

export function formatMessageTimestamp(isoStr) {
  if (!isoStr) return 'Just now';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function formatConversationDate(isoStr) {
  if (!isoStr) return 'Recent';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Recent';
  const now = new Date();
  if (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  ) {
    return 'Today';
  }
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
}
