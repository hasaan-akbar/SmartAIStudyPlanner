/**
 * Canonical Task & Subtask Entity Validation, Formatting, Filtering, Sorting & Pagination Utilities
 * Aligns with SRS §11:
 * - `tasks`: id, user_id, subject_id, title, description, due_at, priority, estimated_minutes, status, completed_at
 * - `task_subtasks`: id, task_id, title, is_completed, sort_order
 */

export const TASK_STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

export const TASK_PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low', rank: 1, badgeClass: 'bg-surface-subtle text-text-secondary' },
  { value: 'medium', label: 'Medium', rank: 2, badgeClass: 'bg-soft-amber text-on-soft-amber' },
  { value: 'high', label: 'High', rank: 3, badgeClass: 'bg-soft-red text-on-soft-red' },
];

export const TASK_DUE_FILTERS = [
  { value: 'all', label: 'Any due date' },
  { value: 'overdue', label: 'Overdue only' },
  { value: 'week', label: 'Due this week' },
];

export const TASK_SORT_OPTIONS = [
  { value: 'due-asc', label: 'Sort: Due date' },
  { value: 'priority-desc', label: 'Sort: Priority' },
  { value: 'duration-asc', label: 'Sort: Duration' },
];

export const MIN_TASK_TITLE_LENGTH = 2;
export const MAX_TASK_TITLE_LENGTH = 160;
export const MAX_TASK_DESCRIPTION_LENGTH = 500;
export const MAX_SUBTASK_TITLE_LENGTH = 140;
export const MAX_SUBTASKS_COUNT = 25;
export const MIN_TASK_ESTIMATED_MINUTES = 15;
export const MAX_TASK_ESTIMATED_MINUTES = 480;
export const DEFAULT_TASKS_PAGE_SIZE = 10;

export function normalizeTaskPriority(raw) {
  const value = String(raw ?? 'medium').trim().toLowerCase();
  if (value === 'high' || value === 'urgent') return 'high';
  if (value === 'low') return 'low';
  return 'medium';
}

export function normalizeTaskStatus(raw) {
  const value = String(raw ?? 'pending').trim().toLowerCase().replace(/\s+/g, '_');
  if (value === 'completed' || value === 'done') return 'completed';
  if (value === 'in_progress' || value === 'in-progress' || value === 'active') {
    return 'in_progress';
  }
  return 'pending';
}

export function getPriorityMeta(priority) {
  const key = normalizeTaskPriority(priority);
  return (
    TASK_PRIORITY_OPTIONS.find((opt) => opt.value === key) || TASK_PRIORITY_OPTIONS[1]
  );
}

export function getStatusDisplayMeta(status) {
  const key = normalizeTaskStatus(status);
  if (key === 'completed') {
    return { label: 'Completed', badgeClass: 'bg-soft-green text-on-soft-green' };
  }
  if (key === 'in_progress') {
    return { label: 'In Progress', badgeClass: 'bg-soft-teal text-primary-navy' };
  }
  return { label: 'Pending', badgeClass: 'bg-surface-subtle text-primary-navy' };
}

export function formatTaskDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  if (total === 0) return '—';
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function formatTaskDueDate(rawDueAt, fallbackLabel = null) {
  if (fallbackLabel) return String(fallbackLabel);
  if (!rawDueAt) return 'No due date';
  const parsed = new Date(rawDueAt);
  if (Number.isNaN(parsed.getTime())) return String(rawDueAt);
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(parsed);
  } catch {
    return String(rawDueAt);
  }
}

/**
 * Splits an ISO/date string into separate local YYYY-MM-DD and HH:MM strings for date + time inputs.
 */
export function splitDueDateAndTime(rawDate) {
  if (!rawDate) return { dueDate: '', dueTime: '23:59' };
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return { dueDate: '', dueTime: '23:59' };
  const pad = (n) => String(n).padStart(2, '0');
  return {
    dueDate: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
    dueTime: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`,
  };
}

/**
 * Combines separate date (YYYY-MM-DD) and optional time (HH:MM) into an ISO string (or null).
 */
export function combineDueDateAndTime(dueDate, dueTime = '23:59') {
  const cleanDate = String(dueDate ?? '').trim();
  if (!cleanDate) return null;
  const cleanTime = /^\d{2}:\d{2}$/.test(String(dueTime ?? '').trim())
    ? String(dueTime).trim()
    : '23:59';
  const parsed = new Date(`${cleanDate}T${cleanTime}:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function toDateTimeLocalValue(rawDate) {
  const { dueDate, dueTime } = splitDueDateAndTime(rawDate);
  return dueDate ? `${dueDate}T${dueTime}` : '';
}

export function isDueDateInPast(rawDueAt, now = new Date()) {
  if (!rawDueAt) return false;
  const parsed = new Date(rawDueAt);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < now.getTime();
}

export function isDueWithinDays(rawDueAt, days = 7, now = new Date()) {
  if (!rawDueAt) return false;
  const parsed = new Date(rawDueAt);
  if (Number.isNaN(parsed.getTime())) return false;
  const start = now.getTime();
  const end = start + days * 24 * 60 * 60 * 1000;
  return parsed.getTime() >= start && parsed.getTime() <= end;
}

/**
 * Normalizes a list of subtasks to SRS `task_subtasks` shape.
 */
export function normalizeSubtasks(rawSubtasks) {
  if (!Array.isArray(rawSubtasks)) return [];
  return rawSubtasks
    .filter((st) => st && typeof st === 'object')
    .map((st, idx) => ({
      id: st.id !== undefined && st.id !== null ? String(st.id) : `st-${idx + 1}`,
      title: String(st.title ?? st.text ?? '').trim().slice(0, MAX_SUBTASK_TITLE_LENGTH),
      isCompleted: Boolean(st.is_completed ?? st.isCompleted ?? st.done),
      sortOrder: typeof st.sort_order === 'number' ? st.sort_order : typeof st.sortOrder === 'number' ? st.sortOrder : idx,
    }))
    .filter((st) => st.title.length > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Detects duplicate tasks (same normalized title within the same subject and same due date).
 */
export function findDuplicateTask(values, existingTasks = [], excludeId = null) {
  const list = Array.isArray(existingTasks) ? existingTasks : [];
  const candidateTitle = String(values?.title ?? '').trim().toLowerCase();
  const candidateSubject = String(values?.subjectId ?? '').trim();
  const candidateDate = values?.dueDate
    ? String(values.dueDate).trim()
    : values?.dueAt
      ? splitDueDateAndTime(values.dueAt).dueDate
      : '';

  if (!candidateTitle) return null;

  for (const task of list) {
    if (!task) continue;
    if (excludeId !== null && excludeId !== undefined && String(task.id) === String(excludeId)) {
      continue;
    }

    const existingTitle = String(task.title ?? '').trim().toLowerCase();
    const existingSubject = String(task.subjectId ?? '').trim();
    const existingDate = task.dueAt ? splitDueDateAndTime(task.dueAt).dueDate : '';

    if (
      candidateTitle === existingTitle &&
      candidateSubject === existingSubject &&
      candidateDate === existingDate
    ) {
      return {
        field: 'title',
        existing: task,
        message: `A task titled "${task.title}" with the same subject and due date already exists.`,
      };
    }
  }

  return null;
}

/**
 * Validates Add / Edit Task form inputs, including required due date (when requireDueDate=true),
 * duration bounds (15–480 mins), subtasks, and duplicate detection.
 */
export function validateTaskForm(
  values,
  { existingTasks = [], excludeId = null, requireDueDate = false } = {}
) {
  const errors = {};
  const title = String(values?.title ?? '').trim();
  const description = String(values?.description ?? '');
  const rawMinutes = values?.estimatedMinutes;
  const parsedMinutes =
    typeof rawMinutes === 'number'
      ? rawMinutes
      : Number.parseInt(String(rawMinutes ?? ''), 10);

  if (!title || title.length < MIN_TASK_TITLE_LENGTH) {
    errors.title = `Please enter a task title (at least ${MIN_TASK_TITLE_LENGTH} characters).`;
  } else if (title.length > MAX_TASK_TITLE_LENGTH) {
    errors.title = `Task title must be ${MAX_TASK_TITLE_LENGTH} characters or fewer.`;
  }

  if (description.length > MAX_TASK_DESCRIPTION_LENGTH) {
    errors.description = `Description must be ${MAX_TASK_DESCRIPTION_LENGTH} characters or fewer.`;
  }

  if (
    !Number.isFinite(parsedMinutes) ||
    parsedMinutes < MIN_TASK_ESTIMATED_MINUTES ||
    parsedMinutes > MAX_TASK_ESTIMATED_MINUTES
  ) {
    errors.estimatedMinutes = `Enter ${MIN_TASK_ESTIMATED_MINUTES} to ${MAX_TASK_ESTIMATED_MINUTES} minutes.`;
  }

  const hasSplitDate = values?.dueDate !== undefined;
  if (hasSplitDate) {
    const cleanDate = String(values.dueDate ?? '').trim();
    if (requireDueDate && !cleanDate) {
      errors.dueDate = 'Please select a due date.';
    } else if (cleanDate && !combineDueDateAndTime(cleanDate, values.dueTime)) {
      errors.dueDate = 'Please enter a valid due date.';
    }
  } else if (values?.dueAt) {
    const parsedDue = new Date(values.dueAt);
    if (Number.isNaN(parsedDue.getTime())) {
      errors.dueAt = 'Please enter a valid due date and time.';
    }
  } else if (requireDueDate) {
    errors.dueDate = 'Please select a due date.';
  }

  if (Array.isArray(values?.subtasks) && values.subtasks.length > MAX_SUBTASKS_COUNT) {
    errors.subtasks = `A task can have at most ${MAX_SUBTASKS_COUNT} subtasks.`;
  }

  if (!errors.title && existingTasks.length > 0) {
    const duplicate = findDuplicateTask(values, existingTasks, excludeId);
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
 * Serializes Task form state into SRS-aligned backend payload (`tasks` + `task_subtasks` tables).
 */
export function serializeTaskPayload(values) {
  const title = String(values?.title ?? '').trim();
  const description = String(values?.description ?? '').trim();
  const parsedMinutes = Number.parseInt(String(values?.estimatedMinutes ?? '60'), 10);
  const safeMinutes = Number.isFinite(parsedMinutes)
    ? Math.min(MAX_TASK_ESTIMATED_MINUTES, Math.max(MIN_TASK_ESTIMATED_MINUTES, parsedMinutes))
    : 60;

  let dueAtIso = null;
  if (values?.dueDate !== undefined) {
    dueAtIso = combineDueDateAndTime(values.dueDate, values.dueTime);
  } else if (values?.dueAt) {
    const parsed = new Date(values.dueAt);
    if (!Number.isNaN(parsed.getTime())) {
      dueAtIso = parsed.toISOString();
    }
  }

  const subjectId = values?.subjectId ? String(values.subjectId).trim() : null;

  const subtasksPayload = Array.isArray(values?.subtasks)
    ? values.subtasks
        .map((st, idx) => ({
          id: st.id && !String(st.id).startsWith('local-') ? st.id : undefined,
          title: String(st.title ?? '').trim().slice(0, MAX_SUBTASK_TITLE_LENGTH),
          is_completed: Boolean(st.isCompleted ?? st.is_completed),
          sort_order: idx,
        }))
        .filter((st) => st.title.length > 0)
    : undefined;

  return {
    title,
    description: description || null,
    subject_id: subjectId || null,
    subjectId: subjectId || null,
    priority: normalizeTaskPriority(values?.priority),
    due_at: dueAtIso,
    dueAt: dueAtIso,
    estimated_minutes: safeMinutes,
    estimatedMinutes: safeMinutes,
    status: normalizeTaskStatus(values?.status),
    ...(subtasksPayload !== undefined ? { subtasks: subtasksPayload } : {}),
  };
}

/**
 * Computes summary counts (active, overdue, pending, in_progress, completed) across all tasks.
 */
export function computeTasksSummary(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  let pendingCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;
  let overdueCount = 0;

  for (const task of list) {
    if (task.isCompleted) {
      completedCount += 1;
    } else {
      if (task.status === 'in_progress') inProgressCount += 1;
      else pendingCount += 1;
      if (task.isOverdue) overdueCount += 1;
    }
  }

  return {
    totalCount: list.length,
    activeCount: pendingCount + inProgressCount,
    pendingCount,
    inProgressCount,
    completedCount,
    overdueCount,
  };
}

/**
 * Applies status tab, subject, priority, due-date, search filters, and sorting to tasks.
 */
export function filterAndSortTasks(
  tasks,
  {
    statusTab = 'all',
    subjectFilter = 'all',
    priorityFilter = 'all',
    dueFilter = 'all',
    searchQuery = '',
    sortBy = 'due-asc',
    now = new Date(),
  } = {}
) {
  const list = Array.isArray(tasks) ? tasks : [];
  const cleanQuery = String(searchQuery ?? '').trim().toLowerCase();

  const filtered = list.filter((task) => {
    if (statusTab !== 'all') {
      const normalizedStatus = task.isCompleted ? 'completed' : normalizeTaskStatus(task.status);
      if (normalizedStatus !== statusTab) return false;
    }

    if (subjectFilter !== 'all') {
      const matchesSubjectId = task.subjectId && String(task.subjectId) === String(subjectFilter);
      const matchesSubjectCode =
        task.subjectCode &&
        task.subjectCode.toLowerCase() === String(subjectFilter).toLowerCase();
      if (!matchesSubjectId && !matchesSubjectCode) return false;
    }

    if (priorityFilter !== 'all') {
      if (normalizeTaskPriority(task.priority) !== normalizeTaskPriority(priorityFilter)) {
        return false;
      }
    }

    if (dueFilter === 'overdue') {
      if (!(task.isOverdue && !task.isCompleted)) return false;
    } else if (dueFilter === 'week') {
      if (task.isCompleted || !isDueWithinDays(task.dueAt, 7, now)) return false;
    }

    if (cleanQuery) {
      const haystack = [task.title, task.subjectCode, task.subjectName, task.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(cleanQuery)) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'priority-desc') {
      const rankDiff = getPriorityMeta(b.priority).rank - getPriorityMeta(a.priority).rank;
      if (rankDiff !== 0) return rankDiff;
    }

    if (sortBy === 'duration-asc') {
      const durDiff = (a.estimatedMinutes || 0) - (b.estimatedMinutes || 0);
      if (durDiff !== 0) return durDiff;
    }

    const aTime = a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY;
    const bTime = b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY;
    const safeA = Number.isNaN(aTime) ? Number.POSITIVE_INFINITY : aTime;
    const safeB = Number.isNaN(bTime) ? Number.POSITIVE_INFINITY : bTime;
    if (safeA !== safeB) return safeA - safeB;

    return a.title.localeCompare(b.title);
  });

  return sorted;
}

/**
 * Slices a filtered task list cleanly for client-side pagination when all tasks are loaded.
 */
export function paginateTasks(tasks, page = 1, pageSize = DEFAULT_TASKS_PAGE_SIZE) {
  const list = Array.isArray(tasks) ? tasks : [];
  const safeSize = Math.max(1, Number(pageSize) || DEFAULT_TASKS_PAGE_SIZE);
  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIndex = (currentPage - 1) * safeSize;
  const items = list.slice(startIndex, startIndex + safeSize);

  return {
    items,
    currentPage,
    totalPages,
    totalItems,
    pageSize: safeSize,
    startItem: totalItems === 0 ? 0 : startIndex + 1,
    endItem: Math.min(startIndex + safeSize, totalItems),
  };
}
