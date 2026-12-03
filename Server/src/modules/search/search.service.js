import { searchRepository as defaultSearchRepository } from './search.repository.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toIso(value) {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function serializeSubject(row) {
  const targetMinutes = Number(row.target_minutes || 0);
  return {
    id: Number(row.id),
    type: 'subject',
    code: row.code || null,
    name: row.name,
    difficulty: row.difficulty || 'standard',
    status: row.status || 'active',
    weekly_target_hours: targetMinutes > 0 ? Math.round((targetMinutes / 60) * 10) / 10 : null,
    colorToken: row.color || 'teal',
  };
}

function serializeTask(row, now) {
  const dueIso = toIso(row.due_at);
  const isCompleted = row.status === 'completed';
  const isOverdue = !isCompleted && Boolean(dueIso) && new Date(dueIso).getTime() < now.getTime();
  return {
    id: Number(row.id),
    type: 'task',
    title: row.title,
    status: row.status,
    priority: row.priority || 'medium',
    due_date: dueIso,
    isOverdue,
    subject_code: row.subject_code || null,
    subjectName: row.subject_name || null,
  };
}

function serializeExam(row, now) {
  const examIso = toIso(row.starts_at);
  let daysRemaining = null;
  if (examIso) {
    const startOfExam = new Date(examIso);
    const diff = Math.ceil((startOfExam.getTime() - now.getTime()) / MS_PER_DAY);
    daysRemaining = diff;
  }
  return {
    id: Number(row.id),
    type: 'exam',
    title: row.title,
    exam_date: examIso,
    location: row.location || null,
    importance: row.importance || 'medium',
    days_remaining: daysRemaining,
    subject_code: row.subject_code || null,
    subjectName: row.subject_name || null,
  };
}

function serializeSession(row) {
  return {
    id: Number(row.id),
    type: 'session',
    title: row.title || row.subject_name || 'Study Session',
    status: row.status || 'scheduled',
    start_time: toIso(row.starts_at),
    duration_minutes: Number(row.planned_minutes || 0) || null,
    subject_code: row.subject_code || null,
    subjectName: row.subject_name || null,
  };
}

/**
 * Factory creating the authorized learner Global Search service (Screen 51).
 */
export function createSearchService({
  repository = defaultSearchRepository,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    async searchWorkspace(userId, { q = '', type = 'all', showAll = false, limit = 20 } = {}) {
      const now = nowProvider();

      if (!q && !showAll) {
        return {
          query: '',
          type,
          results: { subjects: [], tasks: [], exams: [], sessions: [] },
          counts: { subjects: 0, tasks: 0, exams: 0, sessions: 0, all: 0 },
          total_count: 0,
        };
      }

      const wantSubjects = type === 'all' || type === 'subjects';
      const wantTasks = type === 'all' || type === 'tasks';
      const wantExams = type === 'all' || type === 'exams';
      const wantSessions = type === 'all' || type === 'sessions';

      const [rawSubjects, rawTasks, rawExams, rawSessions] = await Promise.all([
        wantSubjects
          ? repository.searchSubjectsForUser(userId, { q, showAll, limit })
          : Promise.resolve([]),
        wantTasks
          ? repository.searchTasksForUser(userId, { q, showAll, limit, nowUtc: now })
          : Promise.resolve([]),
        wantExams
          ? repository.searchExamsForUser(userId, { q, showAll, limit })
          : Promise.resolve([]),
        wantSessions
          ? repository.searchSessionsForUser(userId, { q, showAll, limit })
          : Promise.resolve([]),
      ]);

      const subjects = rawSubjects.map(serializeSubject);
      const tasks = rawTasks.map((t) => serializeTask(t, now));
      const exams = rawExams.map((e) => serializeExam(e, now));
      const sessions = rawSessions.map(serializeSession);

      const counts = {
        subjects: subjects.length,
        tasks: tasks.length,
        exams: exams.length,
        sessions: sessions.length,
        all: subjects.length + tasks.length + exams.length + sessions.length,
      };

      return {
        query: q,
        type,
        results: {
          subjects,
          tasks,
          exams,
          sessions,
        },
        counts,
        total_count: counts.all,
      };
    },
  };
}

export const searchService = createSearchService();

export default searchService;
