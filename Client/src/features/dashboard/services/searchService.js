import { WORKSPACE_ROUTES } from '../../../app/constants/routes.js';
import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';

export const MAX_SEARCH_QUERY_LENGTH = 120;
export const MAX_RECENT_SEARCHES = 5;
export const RECENT_SEARCHES_STORAGE_KEY = 'sasp_global_recent_searches';

export const SEARCH_CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'subjects', label: 'Subjects' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'exams', label: 'Exams' },
  { key: 'sessions', label: 'Study Sessions' },
];

export const SEARCH_GROUP_META = [
  { key: 'subjects', label: 'Subjects' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'exams', label: 'Exams' },
  { key: 'sessions', label: 'Study Sessions' },
];

export const QUICK_SEARCH_SUGGESTIONS = [
  { key: 'overdue', label: 'Overdue tasks', query: 'Overdue', category: 'tasks', showAll: false },
  { key: 'quiz', label: 'Upcoming quizzes', query: 'Quiz', category: 'exams', showAll: false },
  { key: 'all', label: 'Show all items', query: '', category: 'all', showAll: true },
];

const VALID_CATEGORY_KEYS = new Set(SEARCH_CATEGORIES.map((c) => c.key));

const TYPE_TO_GROUP = {
  subject: 'subjects',
  subjects: 'subjects',
  task: 'tasks',
  tasks: 'tasks',
  exam: 'exams',
  exams: 'exams',
  session: 'sessions',
  sessions: 'sessions',
  study_session: 'sessions',
  studysession: 'sessions',
};

const GROUP_TO_TYPE = {
  subjects: 'subject',
  tasks: 'task',
  exams: 'exam',
  sessions: 'session',
};

export function normalizeSearchQuery(raw) {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SEARCH_QUERY_LENGTH);
}

export function normalizeCategory(raw) {
  const key = String(raw ?? 'all').trim().toLowerCase();
  return VALID_CATEGORY_KEYS.has(key) ? key : 'all';
}

function isRestrictedItem(raw) {
  if (!raw || typeof raw !== 'object') return true;
  if (raw.isAdminOnly || raw.adminOnly || raw.restricted) return true;
  const scope = String(raw.scope ?? raw.visibility ?? '').toLowerCase();
  if (scope === 'admin' || scope === 'system' || scope === 'internal') return true;
  return false;
}

/**
 * Resolves the authorized student workspace destination route for a search result item.
 * Returns null for unrecognized or restricted resource types so they are never exposed.
 */
export function resolveSearchResultRoute(item) {
  if (!item || typeof item !== 'object' || isRestrictedItem(item)) return null;

  const normalizedType = TYPE_TO_GROUP[String(item.type ?? item.resourceType ?? '').toLowerCase()];
  if (!normalizedType) return null;

  const rawId = item.id ?? item.resourceId ?? item.entityId;
  const encodedId =
    rawId !== undefined && rawId !== null && String(rawId).trim() !== ''
      ? encodeURIComponent(String(rawId).trim())
      : null;

  if (normalizedType === 'subjects') {
    return encodedId ? `${WORKSPACE_ROUTES.SUBJECTS}/${encodedId}` : WORKSPACE_ROUTES.SUBJECTS;
  }
  if (normalizedType === 'tasks') {
    return encodedId ? `${WORKSPACE_ROUTES.TASKS}/${encodedId}` : WORKSPACE_ROUTES.TASKS;
  }
  if (normalizedType === 'exams') {
    return encodedId ? `${WORKSPACE_ROUTES.EXAMS}/${encodedId}` : WORKSPACE_ROUTES.EXAMS;
  }
  if (normalizedType === 'sessions') {
    return encodedId ? `/sessions/${encodedId}/focus` : WORKSPACE_ROUTES.PLANNER;
  }

  return null;
}

function resolveSubjectDotClass(item) {
  const explicit = String(item.colorToken ?? item.accent ?? '').toLowerCase();
  if (explicit === 'warning' || explicit === 'amber') return 'bg-warning';
  if (explicit === 'error' || explicit === 'red') return 'bg-error';
  if (explicit === 'navy' || explicit === 'primary-navy') return 'bg-primary-navy';
  if (explicit === 'success' || explicit === 'green') return 'bg-success';

  const difficulty = String(item.difficulty ?? '').toLowerCase();
  if (difficulty === 'medium') return 'bg-warning';
  if (difficulty === 'hard' || difficulty === 'high') return 'bg-primary';
  if (difficulty === 'easy' || difficulty === 'low') return 'bg-success';
  return 'bg-primary';
}

function normalizeSubjectItem(raw) {
  const code = raw.code ?? raw.subjectCode ?? '';
  const name = raw.name ?? raw.title ?? 'Untitled Subject';
  const title = code && !String(name).startsWith(code) ? `${code} · ${name}` : String(name);

  const metaParts = [];
  if (raw.status) metaParts.push(capitalizeLabel(raw.status));
  if (raw.difficulty) metaParts.push(capitalizeLabel(raw.difficulty));
  const targetHours = raw.weeklyTargetHours ?? raw.weekly_target_hours ?? raw.targetHours;
  if (typeof targetHours === 'number' && !Number.isNaN(targetHours)) {
    metaParts.push(`Target ${targetHours.toFixed(1)} hrs/wk`);
  }

  const route = resolveSearchResultRoute({ ...raw, type: 'subject' });
  if (!route) return null;

  return {
    id: String(raw.id ?? raw.resourceId ?? title),
    type: 'subject',
    group: 'subjects',
    title,
    subtitle: raw.subtitle || metaParts.join(' · ') || 'Active subject',
    badgeLabel: 'Subject',
    badgeVariant: 'plain',
    dotClass: resolveSubjectDotClass(raw),
    icon: null,
    iconClass: '',
    route,
  };
}

function normalizeTaskItem(raw) {
  const status = String(raw.status ?? 'pending').toLowerCase();
  const isOverdue = status === 'overdue' || Boolean(raw.isOverdue);
  const isCompleted = status === 'completed' || status === 'done';
  const isInProgress = status === 'in_progress' || status === 'in-progress' || status === 'active';

  const metaParts = [];
  const subjectCode = raw.subjectCode ?? raw.subject_code ?? raw.subjectName ?? '';
  if (subjectCode) metaParts.push(subjectCode);
  if (raw.dueLabel || raw.dueDate || raw.due_date) {
    metaParts.push(
      raw.dueLabel ? String(raw.dueLabel) : `Due ${formatShortDate(raw.dueDate ?? raw.due_date)}`
    );
  }
  if (raw.priority) metaParts.push(`${capitalizeLabel(raw.priority)} Priority`);

  let badgeLabel = 'Pending';
  let badgeTone = 'neutral';
  let icon = 'assignment';
  let iconClass = 'text-primary-navy';

  if (isOverdue) {
    badgeLabel = 'Overdue';
    badgeTone = 'error';
    icon = 'assignment_late';
    iconClass = 'text-error';
  } else if (isCompleted) {
    badgeLabel = 'Completed';
    badgeTone = 'success';
    icon = 'task_alt';
    iconClass = 'text-success';
  } else if (isInProgress) {
    badgeLabel = 'In Progress';
    badgeTone = 'teal';
    icon = 'assignment';
    iconClass = 'text-primary';
  }

  const route = resolveSearchResultRoute({ ...raw, type: 'task' });
  if (!route) return null;

  return {
    id: String(raw.id ?? raw.resourceId ?? raw.title ?? 'task'),
    type: 'task',
    group: 'tasks',
    title: String(raw.title ?? raw.name ?? 'Untitled Task'),
    subtitle: raw.subtitle || metaParts.join(' · ') || 'Task',
    badgeLabel,
    badgeVariant: 'pill',
    badgeTone,
    dotClass: '',
    icon,
    iconClass,
    route,
  };
}

function normalizeExamItem(raw) {
  const metaParts = [];
  if (raw.dateLabel || raw.examDate || raw.exam_date) {
    metaParts.push(
      raw.dateLabel ? String(raw.dateLabel) : formatShortDate(raw.examDate ?? raw.exam_date)
    );
  }
  if (raw.timeWindow || raw.timeRange) metaParts.push(String(raw.timeWindow ?? raw.timeRange));
  if (raw.location) metaParts.push(String(raw.location));
  if (raw.importance) metaParts.push(`${capitalizeLabel(raw.importance)} Importance`);

  const daysRemaining =
    typeof raw.daysRemaining === 'number'
      ? raw.daysRemaining
      : typeof raw.days_remaining === 'number'
        ? raw.days_remaining
        : null;

  let badgeLabel = raw.countdownLabel || 'Upcoming';
  let badgeTone = 'neutral';
  if (daysRemaining !== null) {
    if (daysRemaining < 0) {
      badgeLabel = 'Past';
      badgeTone = 'neutral';
    } else if (daysRemaining === 0) {
      badgeLabel = 'Today';
      badgeTone = 'error';
    } else if (daysRemaining === 1) {
      badgeLabel = 'Tomorrow';
      badgeTone = 'error';
    } else {
      badgeLabel = `In ${daysRemaining} days`;
      badgeTone = daysRemaining <= 7 ? 'amber' : 'neutral';
    }
  }

  const route = resolveSearchResultRoute({ ...raw, type: 'exam' });
  if (!route) return null;

  return {
    id: String(raw.id ?? raw.resourceId ?? raw.title ?? 'exam'),
    type: 'exam',
    group: 'exams',
    title: String(raw.title ?? raw.name ?? 'Untitled Exam'),
    subtitle: raw.subtitle || metaParts.join(' · ') || 'Scheduled exam',
    badgeLabel,
    badgeVariant: 'pill',
    badgeTone,
    dotClass: '',
    icon: 'school',
    iconClass: 'text-primary-navy',
    route,
  };
}

function normalizeSessionItem(raw) {
  const metaParts = [];
  const subjectCode = raw.subjectCode ?? raw.subject_code ?? raw.subjectName ?? '';
  if (subjectCode) metaParts.push(subjectCode);
  if (raw.scheduleLabel || raw.startTime || raw.start_time) {
    metaParts.push(
      raw.scheduleLabel
        ? String(raw.scheduleLabel)
        : formatShortDate(raw.startTime ?? raw.start_time)
    );
  }
  const durationMinutes = raw.durationMinutes ?? raw.duration_minutes;
  if (typeof durationMinutes === 'number' && durationMinutes > 0) {
    metaParts.push(`${durationMinutes} min`);
  }
  if (raw.location) metaParts.push(String(raw.location));

  const status = String(raw.status ?? 'scheduled').toLowerCase();
  let badgeLabel = 'Scheduled';
  let badgeTone = 'muted';
  if (status === 'up_next' || status === 'up-next' || status === 'in_progress' || status === 'active') {
    badgeLabel = status === 'in_progress' || status === 'active' ? 'In Progress' : 'Up Next';
    badgeTone = 'primary';
  } else if (status === 'completed') {
    badgeLabel = 'Completed';
    badgeTone = 'success';
  } else if (status === 'missed') {
    badgeLabel = 'Missed';
    badgeTone = 'error';
  }

  const route = resolveSearchResultRoute({ ...raw, type: 'session' });
  if (!route) return null;

  return {
    id: String(raw.id ?? raw.resourceId ?? raw.title ?? 'session'),
    type: 'session',
    group: 'sessions',
    title: String(raw.title ?? raw.topic ?? 'Study Session'),
    subtitle: raw.subtitle || metaParts.join(' · ') || 'Scheduled study session',
    badgeLabel,
    badgeVariant: 'plain',
    badgeTone,
    dotClass: '',
    icon: 'timer',
    iconClass: 'text-primary',
    route,
  };
}

function capitalizeLabel(value) {
  const str = String(value ?? '').replace(/[_-]+/g, ' ').trim();
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatShortDate(rawDate) {
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return String(rawDate);
  try {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(parsed);
  } catch {
    return String(rawDate);
  }
}

/**
 * Normalizes backend GET /api/v1/search payloads (grouped or flat) into
 * consistent student-authorized result groups.
 */
export function normalizeSearchResults(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : {};

  const groups = {
    subjects: [],
    tasks: [],
    exams: [],
    sessions: [],
  };

  const addByGroup = (groupKey, rawItem) => {
    if (isRestrictedItem(rawItem)) return;
    let normalized = null;
    if (groupKey === 'subjects') normalized = normalizeSubjectItem(rawItem);
    if (groupKey === 'tasks') normalized = normalizeTaskItem(rawItem);
    if (groupKey === 'exams') normalized = normalizeExamItem(rawItem);
    if (groupKey === 'sessions') normalized = normalizeSessionItem(rawItem);
    if (normalized) groups[groupKey].push(normalized);
  };

  // Support grouped structure: { subjects: [], tasks: [], exams: [], sessions / studySessions: [] }
  const groupedSource =
    root.results && typeof root.results === 'object' && !Array.isArray(root.results)
      ? root.results
      : root;

  if (Array.isArray(groupedSource.subjects)) {
    groupedSource.subjects.forEach((item) => addByGroup('subjects', item));
  }
  if (Array.isArray(groupedSource.tasks)) {
    groupedSource.tasks.forEach((item) => addByGroup('tasks', item));
  }
  if (Array.isArray(groupedSource.exams)) {
    groupedSource.exams.forEach((item) => addByGroup('exams', item));
  }
  const rawSessions =
    groupedSource.sessions ?? groupedSource.studySessions ?? groupedSource.study_sessions;
  if (Array.isArray(rawSessions)) {
    rawSessions.forEach((item) => addByGroup('sessions', item));
  }

  // Support flat array structure: { items: [...] } or { results: [...] }
  const flatSource = Array.isArray(root.items)
    ? root.items
    : Array.isArray(root.results)
      ? root.results
      : null;

  if (flatSource) {
    flatSource.forEach((item) => {
      const groupKey = TYPE_TO_GROUP[String(item?.type ?? item?.resourceType ?? '').toLowerCase()];
      if (groupKey) addByGroup(groupKey, item);
    });
  }

  const counts = {
    subjects: groups.subjects.length,
    tasks: groups.tasks.length,
    exams: groups.exams.length,
    sessions: groups.sessions.length,
    all:
      groups.subjects.length +
      groups.tasks.length +
      groups.exams.length +
      groups.sessions.length,
  };

  return {
    groups,
    counts,
    totalCount: counts.all,
  };
}

/**
 * Filters normalized search groups by active category and returns visible groups
 * plus a flattened ordered list for keyboard navigation.
 */
export function filterSearchGroups(normalizedResults, category = 'all') {
  const safeCategory = normalizeCategory(category);
  const groups = normalizedResults?.groups ?? {
    subjects: [],
    tasks: [],
    exams: [],
    sessions: [],
  };

  const visibleGroups = [];
  const flatItems = [];

  for (const meta of SEARCH_GROUP_META) {
    if (safeCategory !== 'all' && meta.key !== safeCategory) continue;
    const items = Array.isArray(groups[meta.key]) ? groups[meta.key] : [];
    if (items.length === 0) continue;

    const startIndex = flatItems.length;
    visibleGroups.push({
      key: meta.key,
      label: meta.label,
      type: GROUP_TO_TYPE[meta.key],
      items,
      startIndex,
    });
    flatItems.push(...items);
  }

  return {
    visibleGroups,
    flatItems,
    visibleCount: flatItems.length,
  };
}

export function loadRecentSearches() {
  if (typeof window === 'undefined' || !window.sessionStorage) return [];
  try {
    const raw = window.sessionStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => normalizeSearchQuery(entry))
      .filter(Boolean)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export function saveRecentSearch(query, currentList = []) {
  const clean = normalizeSearchQuery(query);
  if (!clean) return currentList;

  const deduped = [
    clean,
    ...currentList.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_RECENT_SEARCHES);

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(deduped));
    } catch {
      // Storage unavailable or full — keep in-memory list only
    }
  }

  return deduped;
}

export function clearRecentSearches() {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }
  return [];
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

export const searchService = {
  /**
   * Executes an authenticated student workspace search against GET /api/v1/search.
   * Backend enforces authenticated user_id scoping (BR-01) so only the student's own
   * subjects, tasks, exams, and study sessions are returned.
   */
  async searchWorkspace({ query = '', category = 'all', showAll = false, signal } = {}) {
    const cleanQuery = normalizeSearchQuery(query);
    const cleanCategory = normalizeCategory(category);

    const params = {};
    if (cleanQuery) {
      params.q = cleanQuery;
    } else if (showAll) {
      params.scope = 'all';
    }
    if (cleanCategory !== 'all') {
      params.type = cleanCategory;
    }

    try {
      const response = await httpClient.get('/search', { params, signal });
      return normalizeSearchResults(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Search request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'search');
    }
  },
};
