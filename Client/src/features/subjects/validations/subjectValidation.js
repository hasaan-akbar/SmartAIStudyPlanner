/**
 * Canonical Subject Entity Model, Validation & Summary Utilities
 * Shared consistently across Onboarding, My Subjects, Add/Edit Subject, Study Planner, Tasks, Exams, and Analytics.
 * Aligns with SRS §11 (`subjects` table: id, user_id, name, code, difficulty, target_minutes, color, description, status).
 */

export const SUBJECT_COLOR_OPTIONS = [
  { key: 'teal', label: 'Teal', hex: '#0F766E' },
  { key: 'navy', label: 'Navy', hex: '#14243A' },
  { key: 'amber', label: 'Amber', hex: '#D97706' },
  { key: 'green', label: 'Forest Green', hex: '#15803D' },
  { key: 'indigo', label: 'Indigo', hex: '#4338CA' },
  { key: 'crimson', label: 'Crimson', hex: '#BE123C' },
];

export const SUBJECT_COLOR_HEX_MAP = Object.freeze(
  SUBJECT_COLOR_OPTIONS.reduce((acc, option) => {
    acc[option.key] = option.hex;
    return acc;
  }, {})
);

export const SUBJECT_DIFFICULTY_OPTIONS = [
  { value: 'Standard', label: 'Standard', badgeClass: 'bg-surface-subtle text-primary-navy' },
  { value: 'Challenging', label: 'Challenging', badgeClass: 'bg-soft-amber text-on-soft-amber' },
  { value: 'Intensive', label: 'Intensive', badgeClass: 'bg-soft-red text-on-soft-red' },
];

export const SUBJECT_STATUS_FILTERS = ['active', 'archived', 'all'];

export const MIN_SUBJECT_NAME_LENGTH = 2;
export const MAX_SUBJECT_NAME_LENGTH = 120;
export const MAX_SUBJECT_CODE_LENGTH = 32;
export const MIN_WEEKLY_TARGET_HOURS = 1;
export const MAX_WEEKLY_TARGET_HOURS = 30;
export const MAX_SUBJECT_NOTES_LENGTH = 240;

const DIFFICULTY_ALIASES = {
  standard: 'Standard',
  easy: 'Standard',
  low: 'Standard',
  challenging: 'Challenging',
  medium: 'Challenging',
  moderate: 'Challenging',
  intensive: 'Intensive',
  hard: 'Intensive',
  high: 'Intensive',
};

const HEX_TO_COLOR_KEY = Object.freeze(
  SUBJECT_COLOR_OPTIONS.reduce((acc, option) => {
    acc[option.hex.toLowerCase()] = option.key;
    return acc;
  }, {})
);

export function normalizeSubjectDifficulty(raw) {
  const key = String(raw ?? '').trim().toLowerCase();
  return DIFFICULTY_ALIASES[key] || 'Standard';
}

export function normalizeSubjectColorKey(raw) {
  const value = String(raw ?? '').trim().toLowerCase();
  if (SUBJECT_COLOR_HEX_MAP[value]) return value;
  if (HEX_TO_COLOR_KEY[value]) return HEX_TO_COLOR_KEY[value];
  return 'teal';
}

export function resolveSubjectHexColor(colorOrHex) {
  const raw = String(colorOrHex ?? '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  const key = normalizeSubjectColorKey(raw);
  return SUBJECT_COLOR_HEX_MAP[key] || SUBJECT_COLOR_HEX_MAP.teal;
}

export function getDifficultyBadgeClass(difficulty) {
  const normalized = normalizeSubjectDifficulty(difficulty);
  const found = SUBJECT_DIFFICULTY_OPTIONS.find((opt) => opt.value === normalized);
  return found ? found.badgeClass : 'bg-surface-subtle text-primary-navy';
}

/**
 * Normalizes a backend MySQL subject record (camelCase or snake_case) into the canonical UI model.
 */
export function normalizeSubject(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const id = raw.id ?? raw.subject_id ?? raw.subjectId;
  if (id === undefined || id === null || String(id).trim() === '') return null;

  const rawTargetMinutes = raw.target_minutes ?? raw.targetMinutes;
  const rawTargetHours = raw.targetHours ?? raw.target_hours ?? raw.weeklyTargetHours ?? raw.hours;

  let targetMinutes = 300; // 5.0 hrs/wk fallback when unspecified
  if (typeof rawTargetMinutes === 'number' && Number.isFinite(rawTargetMinutes) && rawTargetMinutes >= 0) {
    targetMinutes = Math.round(rawTargetMinutes);
  } else if (typeof rawTargetHours === 'number' && Number.isFinite(rawTargetHours) && rawTargetHours >= 0) {
    targetMinutes = Math.round(rawTargetHours * 60);
  } else if (typeof rawTargetHours === 'string' && rawTargetHours.trim() !== '') {
    const parsed = Number.parseFloat(rawTargetHours);
    if (Number.isFinite(parsed) && parsed >= 0) {
      targetMinutes = Math.round(parsed * 60);
    }
  }

  const targetHours = Number((targetMinutes / 60).toFixed(1));
  const rawStatus = String(raw.status ?? '').trim().toLowerCase();
  const isArchived =
    rawStatus === 'archived' ||
    rawStatus === 'inactive' ||
    Boolean(raw.archived ?? raw.is_archived ?? raw.isArchived);

  const topicsTotal = Number(raw.topicsTotal ?? raw.topics_total ?? raw.totalTopics ?? 0) || 0;
  const topicsDone = Number(raw.topicsDone ?? raw.topics_done ?? raw.completedTopics ?? 0) || 0;

  let progressPercent = null;
  const explicitProgress = raw.progressPercent ?? raw.progress_percent ?? raw.progress;
  if (typeof explicitProgress === 'number' && Number.isFinite(explicitProgress)) {
    progressPercent = Math.min(100, Math.max(0, Math.round(explicitProgress)));
  } else if (topicsTotal > 0) {
    progressPercent = Math.min(100, Math.max(0, Math.round((topicsDone / topicsTotal) * 100)));
  }

  const colorKey = normalizeSubjectColorKey(raw.color ?? raw.color_hex ?? raw.colorHex);

  return {
    id: String(id),
    name: String(raw.name ?? raw.title ?? 'Untitled Subject').trim(),
    code: String(raw.code ?? raw.subject_code ?? raw.subjectCode ?? '').trim(),
    difficulty: normalizeSubjectDifficulty(raw.difficulty),
    targetMinutes,
    targetHours,
    color: colorKey,
    colorHex: resolveSubjectHexColor(raw.color ?? raw.color_hex ?? colorKey),
    description: String(raw.description ?? raw.notes ?? '').trim(),
    status: isArchived ? 'archived' : 'active',
    archived: isArchived,
    topicsDone,
    topicsTotal,
    progressPercent,
    linkedTasksCount: Number(raw.linkedTasksCount ?? raw.tasks_count ?? raw.tasksCount ?? 0) || 0,
    linkedExamsCount: Number(raw.linkedExamsCount ?? raw.exams_count ?? raw.examsCount ?? 0) || 0,
    linkedSessionsCount:
      Number(raw.linkedSessionsCount ?? raw.sessions_count ?? raw.sessionsCount ?? 0) || 0,
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    updatedAt: raw.updated_at ?? raw.updatedAt ?? null,
  };
}

/**
 * Normalizes GET /api/v1/subjects payloads (array, { subjects }, { items }, or { data: ... }).
 */
export function normalizeSubjectsResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : rawPayload;

  let list = [];
  if (Array.isArray(root)) {
    list = root;
  } else if (root && typeof root === 'object') {
    if (Array.isArray(root.subjects)) list = root.subjects;
    else if (Array.isArray(root.items)) list = root.items;
    else if (Array.isArray(root.results)) list = root.results;
  }

  const subjects = list.map(normalizeSubject).filter(Boolean);
  const quota =
    root && typeof root === 'object' && !Array.isArray(root) && root.quota
      ? root.quota
      : null;

  return {
    subjects,
    quota,
  };
}

/**
 * Checks whether a candidate subject collides with an existing student subject by name or course code.
 */
export function findDuplicateSubject(values, existingSubjects = [], excludeId = null) {
  const list = Array.isArray(existingSubjects) ? existingSubjects : [];
  const candidateName = String(values?.name ?? '').trim().toLowerCase();
  const candidateCode = String(values?.code ?? '').trim().toLowerCase();

  for (const subject of list) {
    if (!subject) continue;
    if (excludeId !== null && excludeId !== undefined && String(subject.id) === String(excludeId)) {
      continue;
    }

    const existingName = String(subject.name ?? '').trim().toLowerCase();
    const existingCode = String(subject.code ?? '').trim().toLowerCase();

    if (candidateName && existingName && candidateName === existingName) {
      return {
        field: 'name',
        existing: subject,
        message: `You already have a subject named "${subject.name}". Choose a distinct name or edit the existing course.`,
      };
    }

    if (candidateCode && existingCode && candidateCode === existingCode) {
      return {
        field: 'code',
        existing: subject,
        message: `Course code "${subject.code}" is already assigned to "${subject.name}".`,
      };
    }
  }

  return null;
}

/**
 * Validates the Add / Edit Subject form fields, including optional client-side duplicate detection.
 */
export function validateSubjectForm(values, { existingSubjects = [], excludeId = null } = {}) {
  const errors = {};
  const name = String(values?.name ?? '').trim();
  const code = String(values?.code ?? '').trim();
  const description = String(values?.description ?? '');
  const rawHours = values?.targetHours;
  const parsedHours =
    typeof rawHours === 'number' ? rawHours : Number.parseFloat(String(rawHours ?? ''));

  if (!name || name.length < MIN_SUBJECT_NAME_LENGTH) {
    errors.name = `Please enter a subject name (at least ${MIN_SUBJECT_NAME_LENGTH} characters).`;
  } else if (name.length > MAX_SUBJECT_NAME_LENGTH) {
    errors.name = `Subject name must be ${MAX_SUBJECT_NAME_LENGTH} characters or fewer.`;
  }

  if (code.length > MAX_SUBJECT_CODE_LENGTH) {
    errors.code = `Course code must be ${MAX_SUBJECT_CODE_LENGTH} characters or fewer.`;
  }

  if (
    !Number.isFinite(parsedHours) ||
    parsedHours < MIN_WEEKLY_TARGET_HOURS ||
    parsedHours > MAX_WEEKLY_TARGET_HOURS
  ) {
    errors.targetHours = `Enter between ${MIN_WEEKLY_TARGET_HOURS} and ${MAX_WEEKLY_TARGET_HOURS} hours.`;
  }

  if (description.length > MAX_SUBJECT_NOTES_LENGTH) {
    errors.description = `Notes must be ${MAX_SUBJECT_NOTES_LENGTH} characters or fewer.`;
  }

  if (!errors.name && !errors.code && existingSubjects.length > 0) {
    const duplicate = findDuplicateSubject({ name, code }, existingSubjects, excludeId);
    if (duplicate) {
      errors[duplicate.field] = duplicate.message;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Serializes UI subject form state into SRS-aligned backend payload (`subjects` table).
 */
export function serializeSubjectPayload(values) {
  const name = String(values?.name ?? '').trim();
  const code = String(values?.code ?? '').trim();
  const parsedHours = Number.parseFloat(String(values?.targetHours ?? '5'));
  const safeHours = Number.isFinite(parsedHours)
    ? Math.min(MAX_WEEKLY_TARGET_HOURS, Math.max(MIN_WEEKLY_TARGET_HOURS, parsedHours))
    : 5;
  const targetMinutes = Math.round(safeHours * 60);
  const color = normalizeSubjectColorKey(values?.color);
  const difficulty = normalizeSubjectDifficulty(values?.difficulty);
  const status = values?.archived || values?.status === 'archived' ? 'archived' : 'active';
  const description =
    values?.description !== undefined
      ? String(values.description).trim().slice(0, MAX_SUBJECT_NOTES_LENGTH)
      : undefined;

  return {
    name,
    code: code || null,
    difficulty,
    target_minutes: targetMinutes,
    targetHours: Number((targetMinutes / 60).toFixed(1)),
    color,
    color_hex: resolveSubjectHexColor(color),
    description,
    status,
  };
}

/**
 * Formats linked academic records into compact badge/summary strings (SRS BR-07).
 */
export function formatLinkedRecordsSummary(subject) {
  if (!subject || typeof subject !== 'object') {
    return { hasLinked: false, compactPill: '', detailedSummary: '' };
  }

  const tasks = Number(subject.linkedTasksCount || 0);
  const exams = Number(subject.linkedExamsCount || 0);
  const sessions = Number(subject.linkedSessionsCount || 0);

  const pillParts = [];
  if (tasks > 0) pillParts.push(`${tasks} ${tasks === 1 ? 'task' : 'tasks'}`);
  if (exams > 0) pillParts.push(`${exams} ${exams === 1 ? 'exam' : 'exams'}`);

  const detailParts = [...pillParts];
  if (sessions > 0) {
    detailParts.push(`${sessions} ${sessions === 1 ? 'logged session' : 'logged sessions'}`);
  }

  return {
    hasLinked: detailParts.length > 0,
    compactPill: pillParts.length > 0 ? `${pillParts.join(' · ')} linked` : '',
    detailedSummary: detailParts.join(' · '),
  };
}

/**
 * Filters subjects by status tab ('active' | 'archived' | 'all') and search query (name or code).
 */
export function filterSubjects(subjects, { statusFilter = 'active', searchQuery = '' } = {}) {
  const list = Array.isArray(subjects) ? subjects : [];
  const cleanQuery = String(searchQuery ?? '').trim().toLowerCase();

  return list.filter((subject) => {
    if (statusFilter === 'active' && subject.archived) return false;
    if (statusFilter === 'archived' && !subject.archived) return false;

    if (cleanQuery) {
      const matchName = subject.name.toLowerCase().includes(cleanQuery);
      const matchCode = subject.code ? subject.code.toLowerCase().includes(cleanQuery) : false;
      if (!matchName && !matchCode) return false;
    }

    return true;
  });
}

/**
 * Computes active/archived counts and active weekly target hours for the academic summary line.
 */
export function computeSubjectsSummary(subjects) {
  const list = Array.isArray(subjects) ? subjects : [];
  let activeCount = 0;
  let archivedCount = 0;
  let activeTargetMinutes = 0;

  for (const subject of list) {
    if (subject.archived) {
      archivedCount += 1;
    } else {
      activeCount += 1;
      activeTargetMinutes += Number(subject.targetMinutes || 0);
    }
  }

  return {
    totalCount: list.length,
    activeCount,
    archivedCount,
    totalWeeklyHours: Number((activeTargetMinutes / 60).toFixed(1)),
  };
}
