import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { emitCalendarInvalidate } from '../../exams/services/examsService';
import { emitPlannerInvalidate } from '../../tasks/services/tasksService';
import {
  availabilityDraftStorage,
  availabilityService,
} from '../services/availabilityService';
import {
  DEFAULT_WEEKLY_AVAILABILITY,
  cloneWeeklyAvailability,
  suggestNextWindow,
  validateUnavailableException,
  validateWeeklySchedule,
} from '../validations/availabilityValidation';

function cloneExceptions(list) {
  return (Array.isArray(list) ? list : []).map((ex) => ({ ...ex }));
}

function buildSnapshotKey(schedule, exceptions, timeFormat) {
  return JSON.stringify({ schedule, exceptions, timeFormat });
}

/**
 * Workspace Weekly Availability state & backend synchronization hook (Screen 25).
 * Loads configured availability preferences, preserves user settings across edits/resets,
 * validates overlaps/bounds, persists via availabilityService, and notifies AI Planner & Calendar.
 */
export function useWeeklyAvailability() {
  const initialSchedule = useMemo(
    () => availabilityDraftStorage.read() || cloneWeeklyAvailability(DEFAULT_WEEKLY_AVAILABILITY),
    []
  );
  const initialFormat = useMemo(() => availabilityDraftStorage.readTimeFormat(), []);

  const [schedule, setSchedule] = useState(() => cloneWeeklyAvailability(initialSchedule));
  const [exceptions, setExceptions] = useState([]);
  const [timeFormat, setTimeFormatState] = useState(initialFormat);
  const [timezone, setTimezone] = useState(() =>
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC'
  );

  // Baseline snapshot representing the last persisted server configuration (or initial fallback)
  const [savedSnapshot, setSavedSnapshot] = useState(() => ({
    schedule: cloneWeeklyAvailability(initialSchedule),
    exceptions: [],
    timeFormat: initialFormat,
    fromServer: false,
  }));

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccessText, setSaveSuccessText] = useState('');

  const abortRef = useRef(null);
  const savingLockRef = useRef(false);

  const loadAvailability = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const result = await availabilityService.fetchWorkspaceAvailability({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      const loadedSchedule = result.schedule
        ? cloneWeeklyAvailability(result.schedule)
        : availabilityDraftStorage.read() || cloneWeeklyAvailability(DEFAULT_WEEKLY_AVAILABILITY);
      const loadedExceptions = cloneExceptions(result.exceptions);
      const loadedFormat = result.timeFormat || availabilityDraftStorage.readTimeFormat();

      setSchedule(cloneWeeklyAvailability(loadedSchedule));
      setExceptions(cloneExceptions(loadedExceptions));
      setTimeFormatState(loadedFormat);
      if (result.timezone) setTimezone(result.timezone);

      availabilityDraftStorage.save(loadedSchedule);
      availabilityDraftStorage.saveTimeFormat(loadedFormat);

      setSavedSnapshot({
        schedule: cloneWeeklyAvailability(loadedSchedule),
        exceptions: cloneExceptions(loadedExceptions),
        timeFormat: loadedFormat,
        fromServer: Boolean(result.schedule),
      });
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'AVAILABILITY_LOAD_FAILED',
        title: err?.title || 'Unable to load saved availability preferences',
        message:
          err?.message ||
          'Could not retrieve your saved weekly availability from the server. You can retry or review your local draft below.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadAvailability();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadAvailability]);

  const validation = useMemo(() => validateWeeklySchedule(schedule), [schedule]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      buildSnapshotKey(schedule, exceptions, timeFormat) !==
      buildSnapshotKey(savedSnapshot.schedule, savedSnapshot.exceptions, savedSnapshot.timeFormat)
    );
  }, [schedule, exceptions, timeFormat, savedSnapshot]);

  const clearFeedback = useCallback(() => {
    setSaveError(null);
    setSaveSuccessText('');
  }, []);

  const updateSchedule = useCallback(
    (updater) => {
      setSchedule((prev) => {
        const next = updater(prev);
        availabilityDraftStorage.save(next);
        return next;
      });
      clearFeedback();
    },
    [clearFeedback]
  );

  const toggleDayUnavailable = useCallback(
    (dayKey, markedUnavailable) => {
      updateSchedule((prev) =>
        prev.map((day) => {
          if (day.key !== dayKey) return day;
          const available = !markedUnavailable;
          if (available && day.windows.length === 0) {
            return {
              ...day,
              available: true,
              capacity: day.capacity >= 0.5 ? day.capacity : 3.0,
              windows: [{ start: '10:00', end: '13:00' }],
            };
          }
          return {
            ...day,
            available,
            capacity: available ? Math.max(0.5, day.capacity || 3.0) : 0,
          };
        })
      );
    },
    [updateSchedule]
  );

  const updateWindow = useCallback(
    (dayKey, windowIdx, field, value) => {
      updateSchedule((prev) =>
        prev.map((day) => {
          if (day.key !== dayKey) return day;
          return {
            ...day,
            windows: day.windows.map((win, idx) =>
              idx === windowIdx ? { ...win, [field]: value } : win
            ),
          };
        })
      );
    },
    [updateSchedule]
  );

  const addWindow = useCallback(
    (dayKey) => {
      updateSchedule((prev) =>
        prev.map((day) => {
          if (day.key !== dayKey) return day;
          return {
            ...day,
            windows: [...day.windows, suggestNextWindow(day.windows)],
          };
        })
      );
    },
    [updateSchedule]
  );

  const removeWindow = useCallback(
    (dayKey, windowIdx) => {
      updateSchedule((prev) =>
        prev.map((day) => {
          if (day.key !== dayKey) return day;
          return {
            ...day,
            windows: day.windows.filter((_, idx) => idx !== windowIdx),
          };
        })
      );
    },
    [updateSchedule]
  );

  const updateCapacity = useCallback(
    (dayKey, rawValue) => {
      const parsed = parseFloat(rawValue);
      const clamped = Number.isNaN(parsed) ? 0.5 : Math.max(0.5, Math.min(12, parsed));
      updateSchedule((prev) =>
        prev.map((day) => (day.key === dayKey ? { ...day, capacity: clamped } : day))
      );
    },
    [updateSchedule]
  );

  const addException = useCallback(
    (candidate) => {
      const result = validateUnavailableException(candidate, exceptions);
      if (!result.isValid) {
        return result;
      }

      const nextItem = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date: candidate.date.trim(),
        start: candidate.start.trim(),
        end: candidate.end.trim(),
        reason: String(candidate.reason ?? '').trim() || 'Unavailable period',
      };

      setExceptions((prev) =>
        [...prev, nextItem].sort(
          (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)
        )
      );
      clearFeedback();
      return { isValid: true, errors: {} };
    },
    [exceptions, clearFeedback]
  );

  const removeException = useCallback(
    (exceptionId) => {
      setExceptions((prev) => prev.filter((ex) => ex.id !== exceptionId));
      clearFeedback();
    },
    [clearFeedback]
  );

  const setTimeFormat = useCallback(
    (nextFormat) => {
      const resolved = nextFormat === '12h' ? '12h' : '24h';
      setTimeFormatState(resolved);
      availabilityDraftStorage.saveTimeFormat(resolved);
      clearFeedback();
    },
    [clearFeedback]
  );

  const resetChanges = useCallback(() => {
    setSchedule(cloneWeeklyAvailability(savedSnapshot.schedule));
    setExceptions(cloneExceptions(savedSnapshot.exceptions));
    setTimeFormatState(savedSnapshot.timeFormat);
    availabilityDraftStorage.save(savedSnapshot.schedule);
    availabilityDraftStorage.saveTimeFormat(savedSnapshot.timeFormat);
    setSubmitAttempted(false);
    clearFeedback();
  }, [savedSnapshot, clearFeedback]);

  const saveChanges = useCallback(async () => {
    if (savingLockRef.current || isSaving) return false;

    setSubmitAttempted(true);
    setSaveError(null);
    setSaveSuccessText('');

    if (!validation.isValid) {
      return false;
    }

    savingLockRef.current = true;
    setIsSaving(true);

    try {
      await availabilityService.saveRules(schedule, { exceptions, timeFormat });
      availabilityDraftStorage.save(schedule);
      availabilityDraftStorage.saveTimeFormat(timeFormat);

      setSavedSnapshot({
        schedule: cloneWeeklyAvailability(schedule),
        exceptions: cloneExceptions(exceptions),
        timeFormat,
        fromServer: true,
      });

      // Notify AI Study Planner, Calendar, and Dashboard that availability changed
      emitPlannerInvalidate();
      emitCalendarInvalidate();
      emitDashboardInvalidate();

      setSaveSuccessText(
        `Weekly availability saved (${validation.activeDays} active days · ${validation.totalWeeklyCapacityHours.toFixed(1)} hrs/week) and synced to your AI Study Planner.`
      );
      return true;
    } catch (err) {
      setSaveError({
        status: err?.status ?? 0,
        title: err?.title || 'Could not save weekly availability',
        message:
          err?.message ||
          'Unable to persist your weekly availability right now. Your edits are preserved in your local draft.',
        requestId: err?.requestId || null,
      });
      return false;
    } finally {
      savingLockRef.current = false;
      setIsSaving(false);
    }
  }, [isSaving, validation, schedule, exceptions, timeFormat]);

  return {
    schedule,
    exceptions,
    timeFormat,
    timezone,
    validation,
    savedSnapshot,
    hasUnsavedChanges,
    isLoading,
    loadError,
    isSaving,
    submitAttempted,
    saveError,
    saveSuccessText,
    toggleDayUnavailable,
    updateWindow,
    addWindow,
    removeWindow,
    updateCapacity,
    addException,
    removeException,
    setTimeFormat,
    resetChanges,
    saveChanges,
    reloadAvailability: loadAvailability,
  };
}
