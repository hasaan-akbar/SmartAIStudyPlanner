import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';

export const DASHBOARD_INVALIDATE_EVENT = 'sasp:dashboard-invalidate';

export function emitDashboardInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DASHBOARD_INVALIDATE_EVENT));
  }
}

export function getTimeBasedGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatDashboardDate(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

export function getUserInitials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Normalizes backend GET /api/v1/dashboard/summary payloads so partial/missing
 * sub-sections degrade cleanly instead of crashing the dashboard UI.
 */
export function normalizeDashboardSummary(rawPayload) {
  const data = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};

  const todaySessions = Array.isArray(data.todaySessions ?? data.today_sessions)
    ? data.todaySessions ?? data.today_sessions
    : [];

  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const upcomingExams = Array.isArray(data.upcomingExams ?? data.upcoming_exams)
    ? data.upcomingExams ?? data.upcoming_exams
    : [];
  const subjectProgress = Array.isArray(data.subjectProgress ?? data.subject_progress)
    ? data.subjectProgress ?? data.subject_progress
    : [];

  const rawTasksSummary = data.tasksSummary ?? data.tasks_summary ?? null;
  const computedOverdue = tasks.filter(
    (t) => t.status === 'overdue' || Boolean(t.isOverdue)
  ).length;
  const computedCompleted = tasks.filter((t) => t.status === 'completed').length;
  const computedPending = tasks.filter(
    (t) => t.status !== 'completed' && t.status !== 'overdue' && !t.isOverdue
  ).length;

  const tasksSummary = {
    activeCount:
      typeof rawTasksSummary?.activeCount === 'number'
        ? rawTasksSummary.activeCount
        : computedOverdue + computedPending,
    overdueCount:
      typeof rawTasksSummary?.overdueCount === 'number'
        ? rawTasksSummary.overdueCount
        : computedOverdue,
    pendingCount:
      typeof rawTasksSummary?.pendingCount === 'number'
        ? rawTasksSummary.pendingCount
        : computedPending,
    completedCount:
      typeof rawTasksSummary?.completedCount === 'number'
        ? rawTasksSummary.completedCount
        : computedCompleted,
  };

  const rawDaily = data.dailyGoal ?? data.daily_goal ?? null;
  const dailyGoal =
    rawDaily && typeof rawDaily.targetHours === 'number' && rawDaily.targetHours > 0
      ? {
          completedHours: Number(rawDaily.completedHours || 0),
          targetHours: Number(rawDaily.targetHours),
          remainingHours: Math.max(
            0,
            Number(
              rawDaily.remainingHours ??
                rawDaily.targetHours - Number(rawDaily.completedHours || 0)
            )
          ),
          percent: Math.min(
            100,
            Math.max(
              0,
              Math.round(
                rawDaily.percent ??
                  (Number(rawDaily.completedHours || 0) / Number(rawDaily.targetHours)) * 100
              )
            )
          ),
        }
      : null;

  const rawWeekly = data.weeklyTarget ?? data.weekly_target ?? null;
  const weeklyTarget =
    rawWeekly && typeof rawWeekly.targetHours === 'number' && rawWeekly.targetHours > 0
      ? {
          completedHours: Number(rawWeekly.completedHours || 0),
          targetHours: Number(rawWeekly.targetHours),
          percent: Math.min(
            100,
            Math.max(
              0,
              Math.round(
                rawWeekly.percent ??
                  (Number(rawWeekly.completedHours || 0) / Number(rawWeekly.targetHours)) * 100
              )
            )
          ),
          dateRangeLabel: rawWeekly.dateRangeLabel || rawWeekly.date_range_label || '',
        }
      : null;

  const rawChart = data.weeklyStudyHours ?? data.weekly_study_hours ?? null;
  const weeklyStudyHours =
    rawChart && Array.isArray(rawChart.days) && rawChart.days.length > 0
      ? {
          dateRangeLabel: rawChart.dateRangeLabel || rawChart.date_range_label || '',
          totalLoggedHours: Number(rawChart.totalLoggedHours ?? rawChart.total_logged_hours ?? 0),
          dailyGoalHours: Number(rawChart.dailyGoalHours ?? rawChart.daily_goal_hours ?? 0),
          days: rawChart.days,
        }
      : null;

  const nextExam = data.nextExam ?? data.next_exam ?? upcomingExams[0] ?? null;
  const recommendation = data.recommendation ?? data.aiRecommendation ?? null;

  return {
    studentName: data.studentName ?? data.student_name ?? '',
    programLabel: data.programLabel ?? data.program_label ?? '',
    termLabel: data.termLabel ?? data.term_label ?? '',
    unreadNotificationCount: Number(
      data.unreadNotificationCount ?? data.unread_notification_count ?? 0
    ),
    dailyGoal,
    weeklyTarget,
    tasksSummary,
    nextExam,
    todaySessions,
    tasks,
    weeklyStudyHours,
    upcomingExams,
    subjectProgress,
    recommendation,
  };
}

export function isDashboardEmpty(summary) {
  if (!summary) return true;
  const hasTasks = summary.tasks.length > 0 || summary.tasksSummary.activeCount > 0;
  const hasSessions = summary.todaySessions.length > 0;
  const hasExams = summary.upcomingExams.length > 0 || Boolean(summary.nextExam);
  const hasSubjects = summary.subjectProgress.length > 0;
  const hasWeeklyLogs = Boolean(
    summary.weeklyStudyHours && summary.weeklyStudyHours.totalLoggedHours > 0
  );

  return !hasTasks && !hasSessions && !hasExams && !hasSubjects && !hasWeeklyLogs;
}

export function filterDashboardTasks(tasks = [], activeFilter = 'all') {
  if (activeFilter === 'all') return tasks;
  return tasks.filter((task) => {
    const normalizedStatus =
      task.isOverdue || task.status === 'overdue'
        ? 'overdue'
        : task.status === 'completed'
          ? 'completed'
          : 'pending';
    return normalizedStatus === activeFilter;
  });
}

/**
 * Dashboard API integration boundary aligned with SRS §12.2:
 * - GET  /api/v1/dashboard/summary
 * - POST /api/v1/ai/recommendations/:id/apply
 * - POST /api/v1/ai/recommendations/:id/dismiss
 */
export const dashboardService = {
  async fetchSummary() {
    try {
      const response = await httpClient.get('/dashboard/summary');
      const payload = response.data?.data ?? response.data ?? {};
      return normalizeDashboardSummary(payload);
    } catch (error) {
      throw normalizeApiError(error, 'dashboard');
    }
  },

  async applyRecommendation(recommendationId) {
    try {
      const response = await httpClient.post(`/ai/recommendations/${recommendationId}/apply`);
      return response.data?.data ?? response.data ?? { applied: true };
    } catch (error) {
      throw normalizeApiError(error, 'dashboard');
    }
  },

  async dismissRecommendation(recommendationId) {
    try {
      const response = await httpClient.post(`/ai/recommendations/${recommendationId}/dismiss`);
      return response.data?.data ?? response.data ?? { dismissed: true };
    } catch (error) {
      throw normalizeApiError(error, 'dashboard');
    }
  },
};
