import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import {
  CALENDAR_INVALIDATE_EVENT,
  EXAMS_INVALIDATE_EVENT,
  emitCalendarInvalidate,
  examsService,
} from '../../exams/services/examsService';
import {
  SESSIONS_INVALIDATE_EVENT,
  emitSessionsInvalidate,
  sessionsService,
} from '../../sessions/services/sessionsService';
import {
  SUBJECTS_INVALIDATE_EVENT,
  emitSubjectsInvalidate,
  subjectsService,
} from '../../subjects/services/subjectsService';
import {
  PLANNER_INVALIDATE_EVENT,
  TASKS_INVALIDATE_EVENT,
  emitPlannerInvalidate,
  emitTasksInvalidate,
  tasksService,
} from '../../tasks/services/tasksService';
import {
  addDays,
  annotateScheduleConflicts,
  buildWeekDays,
  filterCalendarEvents,
  projectCalendarEvents,
  toLocalDateKey,
} from '../services/calendarProjection';

/**
 * Synchronized Calendar & Timetable data hook aggregating canonical backend modules:
 * - sessionsService (/api/v1/sessions)
 * - tasksService    (/api/v1/tasks)
 * - examsService    (/api/v1/exams)
 * - subjectsService (/api/v1/subjects)
 */
export function useCalendarData() {
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState('week'); // 'week' | 'day'
  const [kindFilter, setKindFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');

  const [sessions, setSessions] = useState([]);
  const [exams, setExams] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [isMutating, setIsMutating] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  const abortRef = useRef(null);

  const weekDays = useMemo(() => buildWeekDays(anchorDate), [anchorDate]);
  const selectedDayKey = useMemo(() => toLocalDateKey(anchorDate), [anchorDate]);
  const weekFromIso = useMemo(() => weekDays[0].date.toISOString(), [weekDays]);
  const weekToIso = useMemo(() => addDays(weekDays[6].date, 1).toISOString(), [weekDays]);

  const loadCalendar = useCallback(
    async ({ silent = false } = {}) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      try {
        const [sessionsRes, tasksRes, examsRes, subjectsRes] = await Promise.allSettled([
          sessionsService.listSessions({
            from: weekFromIso,
            to: weekToIso,
            signal: controller.signal,
          }),
          tasksService.listTasks({ signal: controller.signal }),
          examsService.listExams({ signal: controller.signal }),
          subjectsService.listSubjects({ signal: controller.signal }),
        ]);

        if (controller.signal.aborted) return;

        const allFailed =
          sessionsRes.status === 'rejected' &&
          tasksRes.status === 'rejected' &&
          examsRes.status === 'rejected';

        if (allFailed) {
          const primaryErr = sessionsRes.reason || tasksRes.reason || examsRes.reason;
          if (primaryErr?.isCanceled) return;
          setLoadError({
            status: primaryErr?.status ?? 0,
            code: primaryErr?.code || 'CALENDAR_LOAD_FAILED',
            title: primaryErr?.title || 'Unable to load calendar & timetable',
            message:
              primaryErr?.message ||
              'Could not reach the study sessions, tasks, or exams backend endpoints. Ensure the server is running and try again.',
            requestId: primaryErr?.requestId || null,
          });
          return;
        }

        setSessions(sessionsRes.status === 'fulfilled' ? sessionsRes.value : []);
        setTasks(tasksRes.status === 'fulfilled' ? tasksRes.value : []);
        setExams(examsRes.status === 'fulfilled' ? examsRes.value : []);
        setSubjects(
          subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)
            ? subjectsRes.value.subjects
            : []
        );
        setLoadError(null);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [weekFromIso, weekToIso]
  );

  useEffect(() => {
    loadCalendar();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadCalendar]);

  // Stay synchronized with Dashboard, Tasks, Exams, Subjects, Sessions, and Planner mutations
  useEffect(() => {
    const handleSync = () => loadCalendar({ silent: true });
    const events = [
      CALENDAR_INVALIDATE_EVENT,
      TASKS_INVALIDATE_EVENT,
      EXAMS_INVALIDATE_EVENT,
      SUBJECTS_INVALIDATE_EVENT,
      SESSIONS_INVALIDATE_EVENT,
      PLANNER_INVALIDATE_EVENT,
    ];
    events.forEach((evt) => window.addEventListener(evt, handleSync));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleSync));
    };
  }, [loadCalendar]);

  const weekDateKeys = useMemo(() => new Set(weekDays.map((d) => d.key)), [weekDays]);

  const { visibleEvents, weekConflicts } = useMemo(() => {
    const projected = projectCalendarEvents({ sessions, exams, tasks, subjects });
    const inWeek = projected.filter((ev) => weekDateKeys.has(ev.dateKey));
    const filtered = filterCalendarEvents(inWeek, { kindFilter, subjectFilter });
    const annotated = annotateScheduleConflicts(filtered);
    return {
      visibleEvents: annotated.events,
      weekConflicts: annotated.conflicts,
    };
  }, [sessions, exams, tasks, subjects, weekDateKeys, kindFilter, subjectFilter]);

  const selectedEvent = useMemo(() => {
    if (visibleEvents.length === 0) return null;
    if (selectedEventId) {
      const exact = visibleEvents.find((ev) => ev.id === selectedEventId);
      if (exact) return exact;
    }
    // Prefer an upcoming/today event if available
    const onSelectedDay = visibleEvents.find((ev) => ev.dateKey === selectedDayKey);
    return onSelectedDay || visibleEvents[0];
  }, [visibleEvents, selectedEventId, selectedDayKey]);

  const shiftPeriod = useCallback(
    (direction) => {
      setAnchorDate((prev) => addDays(prev, direction * (viewMode === 'week' ? 7 : 1)));
      setActionFeedback(null);
    },
    [viewMode]
  );

  const jumpToday = useCallback(() => {
    setAnchorDate(new Date());
    setActionFeedback(null);
  }, []);

  const selectDay = useCallback((date) => {
    setAnchorDate(date);
    setActionFeedback(null);
  }, []);

  const syncAllDependents = useCallback(() => {
    emitCalendarInvalidate();
    emitDashboardInvalidate();
    emitPlannerInvalidate();
    emitSessionsInvalidate();
    emitTasksInvalidate();
    emitSubjectsInvalidate();
  }, []);

  const completeEvent = useCallback(
    async (event) => {
      if (!event || isMutating) return;
      setIsMutating(true);
      setActionFeedback(null);

      try {
        if (event.kind === 'session') {
          const updated = await sessionsService.completeSession(event.sourceId, {
            actualMinutes: event.durationMinutes,
          });
          setSessions((prev) =>
            prev.map((s) =>
              s.id === event.sourceId ? updated || { ...s, status: 'completed' } : s
            )
          );
          syncAllDependents();
          setActionFeedback({
            type: 'success',
            message: `Marked "${event.title}" as completed.`,
          });
        } else if (event.kind === 'task') {
          const nextStatus = event.isCompleted ? 'pending' : 'completed';
          const updated = await tasksService.updateTaskStatus(event.sourceId, nextStatus);
          setTasks((prev) =>
            prev.map((t) =>
              t.id === event.sourceId
                ? updated || { ...t, status: nextStatus, isCompleted: nextStatus === 'completed' }
                : t
            )
          );
          syncAllDependents();
          setActionFeedback({
            type: 'success',
            message:
              nextStatus === 'completed'
                ? `Marked task "${event.title}" as completed.`
                : `Reopened task "${event.title}".`,
          });
        }
      } catch (err) {
        setActionFeedback({
          type: 'error',
          message: err?.message || `Unable to update "${event.title}" right now. Please try again.`,
        });
      } finally {
        setIsMutating(false);
      }
    },
    [isMutating, syncAllDependents]
  );

  const rescheduleSession = useCallback(
    async (event, { newDate, newStartTime }) => {
      if (!event || event.kind !== 'session' || isMutating) return false;
      const start = new Date(`${newDate}T${newStartTime}:00`);
      if (Number.isNaN(start.getTime())) {
        setActionFeedback({ type: 'error', message: 'Please enter a valid reschedule date and time.' });
        return false;
      }
      const end = new Date(start.getTime() + (event.durationMinutes || 60) * 60000);

      setIsMutating(true);
      setActionFeedback(null);

      try {
        const updated = await sessionsService.rescheduleSession(event.sourceId, {
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          plannedMinutes: event.durationMinutes || 60,
        });
        setSessions((prev) =>
          prev.map((s) =>
            s.id === event.sourceId
              ? updated || { ...s, startsAt: start.toISOString(), endsAt: end.toISOString() }
              : s
          )
        );
        syncAllDependents();
        setActionFeedback({
          type: 'success',
          message: `Rescheduled "${event.title}" to ${newDate} at ${newStartTime}.`,
        });
        return true;
      } catch (err) {
        setActionFeedback({
          type: 'error',
          message:
            err?.message || `Unable to reschedule "${event.title}" right now. Please try again.`,
        });
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [isMutating, syncAllDependents]
  );

  return {
    anchorDate,
    weekDays,
    selectedDayKey,
    viewMode,
    kindFilter,
    subjectFilter,
    subjects,
    visibleEvents,
    weekConflicts,
    selectedEvent,
    isLoading,
    loadError,
    isMutating,
    actionFeedback,
    setViewMode,
    setKindFilter,
    setSubjectFilter,
    setSelectedEventId,
    clearActionFeedback: () => setActionFeedback(null),
    shiftPeriod,
    jumpToday,
    selectDay,
    reloadCalendar: () => loadCalendar({ silent: false }),
    completeEvent,
    rescheduleSession,
  };
}
