import { WORKSPACE_ROUTES } from '../../../app/constants/routes.js';

/**
 * Pure AI Recommendation Detail normalization, live student-activity enrichment,
 * and decision payload serialization (Screen 30).
 * Strictly preserves backend-provided reasoning/warnings/options and NEVER fabricates
 * AI explanations or confidence scores.
 */

function normalizeTextList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        return String(item.text ?? item.message ?? item.description ?? item.detail ?? '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

function normalizeRelatedItem(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = String(raw.kind ?? raw.type ?? raw.entity_type ?? 'task')
    .trim()
    .toLowerCase();
  const entityId = raw.entity_id ?? raw.entityId ?? raw.task_id ?? raw.subject_id ?? raw.exam_id ?? null;

  return {
    id: String(raw.id ?? entityId ?? `rel-${idx}`),
    entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
    kind,
    subjectLabel: String(raw.subject_label ?? raw.subjectLabel ?? raw.subject_code ?? raw.subjectCode ?? '').trim(),
    title: String(raw.title ?? raw.name ?? 'Linked academic item').trim(),
    impactLabel: String(raw.impact_label ?? raw.impactLabel ?? raw.detail ?? raw.subtitle ?? '').trim(),
    emphasis: String(raw.emphasis ?? raw.tone ?? 'primary').trim().toLowerCase(),
  };
}

function normalizeEditableField(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const key = String(raw.key ?? raw.field ?? `opt_${idx}`).trim();
  const label = String(raw.label ?? key).trim();
  const options = Array.isArray(raw.options)
    ? raw.options
        .map((opt) => {
          if (typeof opt === 'string') return { value: opt, label: opt };
          if (opt && typeof opt === 'object') {
            const val = String(opt.value ?? opt.label ?? '').trim();
            return val ? { value: val, label: String(opt.label ?? val).trim() } : null;
          }
          return null;
        })
        .filter(Boolean)
    : [];

  if (options.length === 0) return null;
  const defaultValue = String(raw.default_value ?? raw.defaultValue ?? options[0].value);
  return { key, label, options, defaultValue };
}

export function normalizeRecommendationDetail(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.recommendation && typeof rawPayload.recommendation === 'object'
        ? rawPayload.recommendation
        : rawPayload.data && typeof rawPayload.data === 'object'
          ? rawPayload.data
          : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const id = root.id ?? root.recommendation_id ?? root.recommendationId ?? null;
  if (id === null || id === undefined || String(id).trim() === '') return null;

  const rawStatus = String(root.status ?? 'pending').trim().toLowerCase();
  const status =
    rawStatus === 'accepted' || rawStatus === 'applied'
      ? 'accepted'
      : rawStatus === 'dismissed' || rawStatus === 'rejected'
        ? 'dismissed'
        : 'pending';

  const relatedItems = (
    Array.isArray(root.related_items)
      ? root.related_items
      : Array.isArray(root.relatedItems)
        ? root.relatedItems
        : []
  )
    .map(normalizeRelatedItem)
    .filter(Boolean);

  const editableFields = (
    Array.isArray(root.editable_fields)
      ? root.editable_fields
      : Array.isArray(root.editableFields)
        ? root.editableFields
        : []
  )
    .map(normalizeEditableField)
    .filter(Boolean);

  return {
    id: String(id),
    categoryLabel: String(
      root.category_label ?? root.categoryLabel ?? root.category ?? 'Advisory Recommendation'
    ).trim(),
    title: String(root.title ?? 'AI Study Recommendation').trim(),
    summary: String(root.summary ?? root.description ?? '').trim(),
    status,
    createdAt: root.created_at ?? root.createdAt ?? null,
    decidedAt: root.decided_at ?? root.decidedAt ?? null,
    relatedItems,
    reasoning: normalizeTextList(root.reasoning ?? root.reasons),
    considerations: normalizeTextList(
      root.considerations ?? root.scheduling_considerations ?? root.schedulingConsiderations
    ),
    warnings: normalizeTextList(root.warnings),
    proposedChanges: normalizeTextList(root.proposed_changes ?? root.proposedChanges),
    editableFields,
  };
}

/**
 * Enriches backend recommendation relatedItems with real persisted student activity
 * (live task completion/overdue status, exam countdown, subject links) without fabricating data.
 */
export function enrichRelatedItemsWithActivity(
  relatedItems = [],
  { subjects = [], tasks = [], exams = [] } = {}
) {
  const subjectById = new Map((Array.isArray(subjects) ? subjects : []).map((s) => [String(s.id), s]));
  const taskById = new Map((Array.isArray(tasks) ? tasks : []).map((t) => [String(t.id), t]));
  const examById = new Map((Array.isArray(exams) ? exams : []).map((e) => [String(e.id), e]));

  return (Array.isArray(relatedItems) ? relatedItems : []).map((item) => {
    let route = null;
    let liveStatusLabel = '';

    if (item.kind === 'task' && item.entityId) {
      route = `${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(item.entityId)}`;
      const matched = taskById.get(item.entityId);
      if (matched) {
        liveStatusLabel = matched.isCompleted
          ? 'Already completed'
          : matched.isOverdue
            ? 'Currently overdue'
            : matched.status === 'in_progress'
              ? 'In progress'
              : 'Pending';
      }
    } else if (item.kind === 'exam' && item.entityId) {
      route = `${WORKSPACE_ROUTES.EXAMS}/${encodeURIComponent(item.entityId)}/edit`;
      const matched = examById.get(item.entityId);
      if (matched) {
        liveStatusLabel = matched.isPast
          ? 'Past exam'
          : typeof matched.daysRemaining === 'number'
            ? `${matched.daysRemaining}d remaining`
            : 'Upcoming exam';
      }
    } else if (item.kind === 'subject' && item.entityId) {
      route = `${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(item.entityId)}`;
      const matched = subjectById.get(item.entityId);
      if (matched) {
        liveStatusLabel =
          matched.status === 'archived'
            ? 'Archived subject'
            : `${Number(matched.weeklyTargetHours || 0).toFixed(1)}h/wk target`;
      }
    }

    return {
      ...item,
      route,
      liveStatusLabel,
    };
  });
}

export function serializeRecommendationDecision({ decision, adjustments = {}, note = '' }) {
  const normalizedDecision = decision === 'accepted' ? 'accepted' : 'dismissed';
  const trimmedNote = String(note ?? '').trim();

  return {
    decision: normalizedDecision,
    ...(normalizedDecision === 'accepted' && Object.keys(adjustments).length > 0
      ? { adjustments }
      : {}),
    ...(trimmedNote ? { note: trimmedNote } : {}),
  };
}
