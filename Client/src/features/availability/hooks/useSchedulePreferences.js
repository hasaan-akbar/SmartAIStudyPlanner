import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { emitPlannerInvalidate } from '../../tasks/services/tasksService';
import { availabilityService } from '../services/availabilityService';
import {
  schedulePreferencesService,
  schedulePreferencesStorage,
} from '../services/schedulePreferencesService';
import {
  parseTimeToMinutes,
  validateWeeklySchedule,
} from '../validations/availabilityValidation';
import {
  DEFAULT_SCHEDULE_PREFERENCES,
  evaluateAvailabilityConflicts,
  validateSchedulePreferences,
} from '../validations/schedulePreferencesValidation';

function summarizeWeeklyAvailability(schedule, exceptions = []) {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    return {
      loaded: false,
      activeDays: 0,
      weeklyCapacityHours: 0,
      maxDayWindowHours: 0,
      longestSingleBlockHours: 0,
      exceptionCount: 0,
    };
  }

  const result = validateWeeklySchedule(schedule);
  let maxDayWindowHours = 0;
  let longestSingleBlockHours = 0;

  for (const day of schedule) {
    if (!day.available) continue;
    const dayHrs = result.dayResults[day.key]?.totalWindowHours || 0;
    if (dayHrs > maxDayWindowHours) maxDayWindowHours = dayHrs;

    for (const win of day.windows || []) {
      const s = parseTimeToMinutes(win.start);
      const e = parseTimeToMinutes(win.end);
      if (!Number.isNaN(s) && !Number.isNaN(e) && e > s) {
        const blockHrs = (e - s) / 60;
        if (blockHrs > longestSingleBlockHours) longestSingleBlockHours = blockHrs;
      }
    }
  }

  return {
    loaded: true,
    activeDays: result.activeDays,
    weeklyCapacityHours: result.totalWeeklyCapacityHours,
    maxDayWindowHours,
    longestSingleBlockHours,
    exceptionCount: Array.isArray(exceptions) ? exceptions.length : 0,
  };
}

/**
 * State & backend integration hook for Screen 26 — Schedule Preferences.
 * Loads scheduling preferences from /api/v1/users/me/preferences and reads a lightweight
 * read-only summary from availabilityService for the Weekly Availability shortcut & conflict hints.
 */
export function useSchedulePreferences() {
  const initialPrefs = useMemo(
    () => schedulePreferencesStorage.read() || { ...DEFAULT_SCHEDULE_PREFERENCES },
    []
  );

  const [preferences, setPreferences] = useState(initialPrefs);
  const [savedSnapshot, setSavedSnapshot] = useState(initialPrefs);
  const [availabilitySummary, setAvailabilitySummary] = useState({
    loaded: false,
    activeDays: 0,
    weeklyCapacityHours: 0,
    maxDayWindowHours: 0,
    longestSingleBlockHours: 0,
    exceptionCount: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccessText, setSaveSuccessText] = useState('');

  const abortRef = useRef(null);
  const savingLockRef = useRef(false);

  const loadPreferences = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const [prefsRes, availRes] = await Promise.allSettled([
        schedulePreferencesService.fetchPreferences({ signal: controller.signal }),
        availabilityService.fetchWorkspaceAvailability({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (availRes.status === 'fulfilled' && availRes.value?.schedule) {
        setAvailabilitySummary(
          summarizeWeeklyAvailability(availRes.value.schedule, availRes.value.exceptions)
        );
      }

      if (prefsRes.status === 'fulfilled') {
        const loaded =
          prefsRes.value || schedulePreferencesStorage.read() || { ...DEFAULT_SCHEDULE_PREFERENCES };
        setPreferences(loaded);
        setSavedSnapshot(loaded);
        schedulePreferencesStorage.save(loaded);
        setLoadError(null);
      } else {
        const err = prefsRes.reason;
        if (err?.isCanceled) return;
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'PREFERENCES_LOAD_FAILED',
          title: err?.title || 'Unable to load saved schedule preferences',
          message:
            err?.message ||
            'Could not retrieve your saved scheduling defaults from the server. You can retry or review your local draft below.',
          requestId: err?.requestId || null,
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadPreferences();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadPreferences]);

  const validation = useMemo(() => validateSchedulePreferences(preferences), [preferences]);

  const availabilityAdvisories = useMemo(
    () => evaluateAvailabilityConflicts(preferences, availabilitySummary),
    [preferences, availabilitySummary]
  );

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(preferences) !== JSON.stringify(savedSnapshot),
    [preferences, savedSnapshot]
  );

  const updateField = useCallback((field, value) => {
    setPreferences((prev) => {
      const next = { ...prev, [field]: value };
      schedulePreferencesStorage.save(next);
      return next;
    });
    setSaveError(null);
    setSaveSuccessText('');
  }, []);

  const cancelChanges = useCallback(() => {
    setPreferences({ ...savedSnapshot });
    schedulePreferencesStorage.save(savedSnapshot);
    setSubmitAttempted(false);
    setSaveError(null);
    setSaveSuccessText('');
  }, [savedSnapshot]);

  const savePreferences = useCallback(async () => {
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
      const saved = await schedulePreferencesService.updatePreferences(preferences);
      setPreferences(saved);
      setSavedSnapshot(saved);
      schedulePreferencesStorage.save(saved);

      // Inform AI Study Planner and Dashboard that scheduling defaults were updated
      emitPlannerInvalidate();
      emitDashboardInvalidate();

      setSaveSuccessText(
        'Schedule preferences saved. Future AI study plan drafts will use these defaults.'
      );
      return true;
    } catch (err) {
      setSaveError({
        status: err?.status ?? 0,
        title: err?.title || 'Could not save schedule preferences',
        message:
          err?.message ||
          'Unable to persist your schedule preferences right now. Your edits remain in your local draft.',
        requestId: err?.requestId || null,
      });
      return false;
    } finally {
      savingLockRef.current = false;
      setIsSaving(false);
    }
  }, [isSaving, validation.isValid, preferences]);

  return {
    preferences,
    availabilitySummary,
    availabilityAdvisories,
    validation,
    hasUnsavedChanges,
    isLoading,
    loadError,
    isSaving,
    submitAttempted,
    saveError,
    saveSuccessText,
    updateField,
    cancelChanges,
    savePreferences,
    reloadPreferences: loadPreferences,
  };
}
