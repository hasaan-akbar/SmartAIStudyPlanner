import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AVAILABILITY_INVALIDATE_EVENT,
  availabilityService,
} from '../../availability/services/availabilityService';
import {
  SCHEDULE_PREFERENCES_INVALIDATE_EVENT,
  schedulePreferencesService,
} from '../../availability/services/schedulePreferencesService';
import { detectLocalTimezone } from '../../availability/validations/schedulePreferencesValidation';
import { EXAMS_INVALIDATE_EVENT, examsService } from '../../exams/services/examsService';
import { SUBJECTS_INVALIDATE_EVENT, subjectsService } from '../../subjects/services/subjectsService';
import {
  PLANNER_INVALIDATE_EVENT,
  TASKS_INVALIDATE_EVENT,
  tasksService,
} from '../../tasks/services/tasksService';
import { plannerService } from '../services/plannerService';
import {
  computeEndDateFromHorizon,
  summarizePlannerAvailability,
  toIsoDateString,
  validatePlannerConfiguration,
} from '../validations/plannerConfigValidation';

/**
 * Study Planner Configuration hook (Screen 27).
 * Aggregates actual persisted academic profile, subjects, tasks, exams, weekly availability,
 * and schedule preferences, validates scheduling constraints, and submits to POST /api/v1/plans/generate.
 */
export function usePlannerConfiguration() {
  const defaultStart = useMemo(() => toIsoDateString(new Date()), []);
  const defaultEnd = useMemo(() => computeEndDateFromHorizon(defaultStart, 14), [defaultStart]);

  const [academicProfile, setAcademicProfile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [exams, setExams] = useState([]);
  const [availabilitySummary, setAvailabilitySummary] = useState(() =>
    summarizePlannerAvailability([], [])
  );
  const [timezone, setTimezone] = useState(() => detectLocalTimezone());

  // User-configurable planning parameters
  const [horizonPreset, setHorizonPreset] = useState('14'); // '7' | '14' | 'custom'
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);
  const [selectedExamIds, setSelectedExamIds] = useState([]);
  const [dailyCapacityHours, setDailyCapacityHours] = useState(3.5);
  const [sessionDurationMinutes, setSessionDurationMinutes] = useState(45);
  const [priorityMode, setPriorityMode] = useState('exam-first');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState(null);
  const [generatedDraft, setGeneratedDraft] = useState(null);

  const abortRef = useRef(null);
  const initializedSelectionRef = useRef(false);
  const generatingLockRef = useRef(false);

  const loadAcademicInputs = useCallback(
    async ({ silent = false } = {}) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      try {
        const [profileRes, subjectsRes, tasksRes, examsRes, availRes, prefsRes] =
          await Promise.allSettled([
            plannerService.fetchAcademicProfile({ signal: controller.signal }),
            subjectsService.listSubjects({ signal: controller.signal }),
            tasksService.listTasks({ signal: controller.signal }),
            examsService.listExams({ signal: controller.signal }),
            availabilityService.fetchWorkspaceAvailability({ signal: controller.signal }),
            schedulePreferencesService.fetchPreferences({ signal: controller.signal }),
          ]);

        if (controller.signal.aborted) return;

        const coreFailed =
          subjectsRes.status === 'rejected' &&
          tasksRes.status === 'rejected' &&
          examsRes.status === 'rejected' &&
          availRes.status === 'rejected';

        if (coreFailed) {
          const primaryErr = subjectsRes.reason || availRes.reason || tasksRes.reason;
          if (primaryErr?.isCanceled) return;
          setLoadError({
            status: primaryErr?.status ?? 0,
            code: primaryErr?.code || 'PLANNER_INPUTS_UNAVAILABLE',
            title: primaryErr?.title || 'Unable to load academic planner inputs',
            message:
              primaryErr?.message ||
              'Could not reach your subjects, tasks, exams, or availability endpoints. Ensure the backend server is running and try again.',
            requestId: primaryErr?.requestId || null,
          });
          return;
        }

        const loadedProfile = profileRes.status === 'fulfilled' ? profileRes.value : null;
        const activeSubjects =
          subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)
            ? subjectsRes.value.subjects.filter((s) => s.status !== 'archived')
            : [];
        const pendingTasks =
          tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)
            ? tasksRes.value.filter((t) => !t.isCompleted)
            : [];
        const upcomingExams =
          examsRes.status === 'fulfilled' && Array.isArray(examsRes.value)
            ? examsRes.value.filter((e) => !e.isPast)
            : [];

        setAcademicProfile(loadedProfile);
        setSubjects(activeSubjects);
        setTasks(pendingTasks);
        setExams(upcomingExams);

        if (availRes.status === 'fulfilled' && availRes.value?.schedule) {
          setAvailabilitySummary(
            summarizePlannerAvailability(availRes.value.schedule, availRes.value.exceptions)
          );
        } else {
          setAvailabilitySummary(summarizePlannerAvailability([], []));
        }

        if (!initializedSelectionRef.current) {
          initializedSelectionRef.current = true;
          setSelectedSubjectIds(activeSubjects.map((s) => String(s.id)));
          setSelectedTaskIds(pendingTasks.map((t) => String(t.id)));
          setSelectedExamIds(upcomingExams.map((e) => String(e.id)));

          if (prefsRes.status === 'fulfilled' && prefsRes.value) {
            const p = prefsRes.value;
            if (p.dailyCapacityHours) setDailyCapacityHours(p.dailyCapacityHours);
            if (p.preferredDurationMinutes) setSessionDurationMinutes(p.preferredDurationMinutes);
            if (p.priorityStrategy) setPriorityMode(p.priorityStrategy);
            if (p.timezone) setTimezone(p.timezone);
            if (p.defaultHorizonDays === 7 || p.defaultHorizonDays === 14) {
              setHorizonPreset(String(p.defaultHorizonDays));
              setEndDate(computeEndDateFromHorizon(defaultStart, p.defaultHorizonDays));
            } else if (p.defaultHorizonDays === 30) {
              setHorizonPreset('custom');
              setEndDate(computeEndDateFromHorizon(defaultStart, 30));
            }
          } else if (loadedProfile?.dailyStudyGoalMinutes > 0) {
            setDailyCapacityHours(
              Math.max(0.5, Math.min(12, Number((loadedProfile.dailyStudyGoalMinutes / 60).toFixed(1))))
            );
          }
        }

        setLoadError(null);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [defaultStart]
  );

  useEffect(() => {
    loadAcademicInputs();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadAcademicInputs]);

  useEffect(() => {
    const handleSync = () => loadAcademicInputs({ silent: true });
    const events = [
      SUBJECTS_INVALIDATE_EVENT,
      TASKS_INVALIDATE_EVENT,
      EXAMS_INVALIDATE_EVENT,
      AVAILABILITY_INVALIDATE_EVENT,
      SCHEDULE_PREFERENCES_INVALIDATE_EVENT,
      PLANNER_INVALIDATE_EVENT,
    ];
    events.forEach((evt) => window.addEventListener(evt, handleSync));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleSync));
    };
  }, [loadAcademicInputs]);

  const handleSelectHorizonPreset = useCallback(
    (preset) => {
      setHorizonPreset(preset);
      if (preset === '7' || preset === '14') {
        setEndDate(computeEndDateFromHorizon(startDate, Number(preset)));
      }
      setGenerateError(null);
      setGeneratedDraft(null);
    },
    [startDate]
  );

  const handleStartDateChange = useCallback(
    (nextStart) => {
      setStartDate(nextStart);
      if (horizonPreset === '7' || horizonPreset === '14') {
        setEndDate(computeEndDateFromHorizon(nextStart, Number(horizonPreset)));
      }
      setGenerateError(null);
      setGeneratedDraft(null);
    },
    [horizonPreset]
  );

  const handleEndDateChange = useCallback((nextEnd) => {
    setEndDate(nextEnd);
    setHorizonPreset('custom');
    setGenerateError(null);
    setGeneratedDraft(null);
  }, []);

  const toggleSubject = useCallback((subjectId) => {
    const id = String(subjectId);
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setGenerateError(null);
    setGeneratedDraft(null);
  }, []);

  const toggleAllSubjects = useCallback(() => {
    setSelectedSubjectIds((prev) =>
      prev.length > 0 ? [] : subjects.map((s) => String(s.id))
    );
    setGenerateError(null);
    setGeneratedDraft(null);
  }, [subjects]);

  const toggleTask = useCallback((taskId) => {
    const id = String(taskId);
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setGenerateError(null);
    setGeneratedDraft(null);
  }, []);

  const toggleExam = useCallback((examId) => {
    const id = String(examId);
    setSelectedExamIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setGenerateError(null);
    setGeneratedDraft(null);
  }, []);

  const constraintResult = useMemo(
    () =>
      validatePlannerConfiguration({
        startDate,
        endDate,
        selectedSubjectIds,
        subjects,
        dailyCapacityHours,
        sessionDurationMinutes,
        priorityMode,
        availabilitySummary,
      }),
    [
      startDate,
      endDate,
      selectedSubjectIds,
      subjects,
      dailyCapacityHours,
      sessionDurationMinutes,
      priorityMode,
      availabilitySummary,
    ]
  );

  const generateStudyPlan = useCallback(async () => {
    if (generatingLockRef.current || isGenerating || !constraintResult.canGenerate) {
      return null;
    }

    generatingLockRef.current = true;
    setIsGenerating(true);
    setGenerateError(null);
    setGeneratedDraft(null);

    try {
      const draft = await plannerService.generatePlan({
        horizonPreset,
        startDate,
        endDate,
        selectedSubjectIds,
        selectedTaskIds,
        selectedExamIds,
        dailyCapacityHours,
        sessionDurationMinutes,
        priorityMode,
        timezone,
      });
      setGeneratedDraft(draft);
      return draft;
    } catch (err) {
      setGenerateError({
        status: err?.status ?? 0,
        code: err?.code || 'PLAN_GENERATION_FAILED',
        title: err?.title || 'Could not generate study plan draft',
        message:
          err?.message ||
          'Unable to generate your study plan draft right now. Your selected inputs have been preserved.',
        requestId: err?.requestId || null,
      });
      return null;
    } finally {
      generatingLockRef.current = false;
      setIsGenerating(false);
    }
  }, [
    isGenerating,
    constraintResult.canGenerate,
    horizonPreset,
    startDate,
    endDate,
    selectedSubjectIds,
    selectedTaskIds,
    selectedExamIds,
    dailyCapacityHours,
    sessionDurationMinutes,
    priorityMode,
    timezone,
  ]);

  return {
    academicProfile,
    subjects,
    tasks,
    exams,
    availabilitySummary,
    timezone,
    horizonPreset,
    startDate,
    endDate,
    selectedSubjectIds,
    selectedTaskIds,
    selectedExamIds,
    dailyCapacityHours,
    sessionDurationMinutes,
    priorityMode,
    constraintResult,
    isLoading,
    loadError,
    isGenerating,
    generateError,
    generatedDraft,
    setDailyCapacityHours: (v) => {
      setDailyCapacityHours(v);
      setGenerateError(null);
      setGeneratedDraft(null);
    },
    setSessionDurationMinutes: (v) => {
      setSessionDurationMinutes(Number(v));
      setGenerateError(null);
      setGeneratedDraft(null);
    },
    setPriorityMode: (v) => {
      setPriorityMode(v);
      setGenerateError(null);
      setGeneratedDraft(null);
    },
    handleSelectHorizonPreset,
    handleStartDateChange,
    handleEndDateChange,
    toggleSubject,
    toggleAllSubjects,
    toggleTask,
    toggleExam,
    generateStudyPlan,
    reloadInputs: () => loadAcademicInputs({ silent: false }),
  };
}
