import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { subjectsService } from '../../subjects/services/subjectsService';
import { tasksService } from '../../tasks/services/tasksService';
import { focusSessionStorage, sessionsService } from '../services/sessionsService';
import {
  computeTimerSnapshot,
  createSessionSubmissionKey,
  serializeSessionCompletionPayload,
} from '../validations/focusTimerUtils';

/**
 * Wall-clock accurate Focus Study Session hook (Screen 31).
 * - Uses Date.now() delta math (immune to browser timer throttling/sleep).
 * - Persists live checkpoint locally for interrupted-session recovery.
 * - Associates sessions with real persisted subjects & tasks.
 * - Prevents duplicate session submissions via lock ref + X-Idempotency-Key.
 * - Emits analytics, dashboard, calendar, tasks, and sessions invalidations on completion.
 */
export function useFocusSession(routeSessionId = null) {
  const [scheduledSessions, setScheduledSessions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [activeSessionRecord, setActiveSessionRecord] = useState(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [sessionTitle, setSessionTitle] = useState('Focus Study Session');
  const [plannedMinutes, setPlannedMinutes] = useState(45);
  const [notes, setNotes] = useState('');

  // Authoritative wall-clock timer state: 'not-started' | 'active' | 'paused' | 'completed' | 'skipped'
  const [timerState, setTimerState] = useState('not-started');
  const [accumulatedElapsedMs, setAccumulatedElapsedMs] = useState(0);
  const [segmentStartedAtMs, setSegmentStartedAtMs] = useState(null);
  const [sessionStartedIso, setSessionStartedIso] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [wasRecovered, setWasRecovered] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadNotice, setLoadNotice] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState(null);

  const submissionKeyRef = useRef(createSessionSubmissionKey(routeSessionId || 'adhoc'));
  const submittingLockRef = useRef(false);
  const abortRef = useRef(null);

  // Persist local recovery checkpoint whenever session is active or paused
  const saveCheckpoint = useCallback((patch) => {
    const prev = focusSessionStorage.read() || {};
    focusSessionStorage.save({
      ...prev,
      ...patch,
      updatedAtMs: Date.now(),
    });
  }, []);

  // Load scheduled session (if routeSessionId) + subjects & tasks context
  const loadSessionContext = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadNotice(null);

    try {
      const requests = [
        subjectsService.listSubjects({ signal: controller.signal }),
        tasksService.listTasks({ signal: controller.signal }),
        sessionsService.listSessions({ signal: controller.signal }),
      ];
      if (routeSessionId) {
        requests.push(
          sessionsService.fetchSessionById(routeSessionId, { signal: controller.signal })
        );
      }

      const [subjectsRes, tasksRes, listRes, detailRes] = await Promise.allSettled(requests);
      if (controller.signal.aborted) return;

      const loadedSubjects =
        subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)
          ? subjectsRes.value.subjects.filter((s) => s.status !== 'archived')
          : [];
      const loadedTasks =
        tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)
          ? tasksRes.value.filter((t) => !t.isCompleted)
          : [];
      const loadedSessions =
        listRes.status === 'fulfilled' && Array.isArray(listRes.value) ? listRes.value : [];

      setSubjects(loadedSubjects);
      setTasks(loadedTasks);
      setScheduledSessions(
        loadedSessions.filter((s) => s.status !== 'completed' && s.status !== 'skipped')
      );

      // Resolve target session record if routeSessionId provided
      let targetSession = null;
      if (routeSessionId) {
        if (detailRes?.status === 'fulfilled' && detailRes.value) {
          targetSession = detailRes.value;
        } else {
          targetSession = loadedSessions.find((s) => s.id === String(routeSessionId)) || null;
          if (!targetSession && detailRes?.status === 'rejected' && !detailRes.reason?.isCanceled) {
            const err = detailRes.reason;
            setLoadNotice({
              status: err?.status ?? 0,
              title: err?.title || 'Scheduled session unavailable',
              message:
                err?.message ||
                'Could not load the scheduled study session from the server. You can retry or run an ad-hoc focus block below.',
            });
          }
        }
      }

      // Check for an interrupted session checkpoint matching this route
      const recovered = focusSessionStorage.read();
      const matchesRoute =
        recovered &&
        (recovered.timerState === 'active' || recovered.timerState === 'paused') &&
        ((routeSessionId && String(recovered.sessionId) === String(routeSessionId)) ||
          (!routeSessionId && !recovered.sessionId));

      if (matchesRoute) {
        setActiveSessionRecord(targetSession || recovered.sessionRecord || null);
        setSelectedSubjectId(recovered.subjectId || targetSession?.subjectId || '');
        setSelectedTaskId(recovered.taskId || targetSession?.taskId || '');
        setSessionTitle(recovered.title || targetSession?.title || 'Focus Study Session');
        setPlannedMinutes(recovered.plannedMinutes || targetSession?.plannedMinutes || 45);
        setNotes(recovered.notes || '');
        setAccumulatedElapsedMs(Number(recovered.accumulatedElapsedMs) || 0);
        setSegmentStartedAtMs(
          recovered.timerState === 'active' && typeof recovered.segmentStartedAtMs === 'number'
            ? recovered.segmentStartedAtMs
            : null
        );
        setSessionStartedIso(recovered.sessionStartedIso || null);
        setTimerState(recovered.timerState);
        if (recovered.submissionKey) {
          submissionKeyRef.current = recovered.submissionKey;
        }
        setWasRecovered(true);
      } else if (targetSession) {
        setActiveSessionRecord(targetSession);
        setSelectedSubjectId(targetSession.subjectId || '');
        setSelectedTaskId(targetSession.taskId || '');
        setSessionTitle(targetSession.title);
        setPlannedMinutes(targetSession.plannedMinutes || 45);
        setNotes(targetSession.notes || '');
        if (targetSession.status === 'completed') {
          setTimerState('completed');
          setAccumulatedElapsedMs((targetSession.actualMinutes || targetSession.plannedMinutes) * 60000);
          setIsSubmitted(true);
        } else if (targetSession.status === 'skipped') {
          setTimerState('skipped');
          setIsSubmitted(true);
        } else {
          setTimerState('not-started');
          setAccumulatedElapsedMs(0);
          setSegmentStartedAtMs(null);
        }
      } else if (loadedSubjects.length > 0 && !selectedSubjectId) {
        setSelectedSubjectId(String(loadedSubjects[0].id));
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSessionId]);

  useEffect(() => {
    loadSessionContext();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadSessionContext]);

  // Wall-clock tick loop + immediate tab visibility resync
  useEffect(() => {
    if (timerState !== 'active') return undefined;

    const tick = () => setNowMs(Date.now());
    const intervalId = window.setInterval(tick, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [timerState]);

  // Warn user on browser refresh/close if a focus session is actively running
  useEffect(() => {
    if (timerState !== 'active' && timerState !== 'paused') return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [timerState]);

  const timerSnapshot = useMemo(
    () =>
      computeTimerSnapshot({
        plannedMinutes,
        accumulatedElapsedMs,
        segmentStartedAtMs: timerState === 'active' ? segmentStartedAtMs : null,
        nowMs,
      }),
    [plannedMinutes, accumulatedElapsedMs, segmentStartedAtMs, timerState, nowMs]
  );

  const selectedSubject = useMemo(
    () => subjects.find((s) => String(s.id) === String(selectedSubjectId)) || null,
    [subjects, selectedSubjectId]
  );

  const selectedTask = useMemo(
    () => tasks.find((t) => String(t.id) === String(selectedTaskId)) || null,
    [tasks, selectedTaskId]
  );

  const selectScheduledSession = useCallback((session) => {
    if (!session) {
      setActiveSessionRecord(null);
      setSessionTitle('Focus Study Session');
      setPlannedMinutes(45);
      return;
    }
    setActiveSessionRecord(session);
    setSelectedSubjectId(session.subjectId || '');
    setSelectedTaskId(session.taskId || '');
    setSessionTitle(session.title);
    setPlannedMinutes(session.plannedMinutes || 45);
    setNotes(session.notes || '');
    submissionKeyRef.current = createSessionSubmissionKey(session.id);
    setSubmitError(null);
    setSubmitSuccess('');
  }, []);

  const startSession = useCallback(() => {
    if (timerState !== 'not-started') return;
    const now = Date.now();
    const iso = new Date(now).toISOString();
    const key = createSessionSubmissionKey(activeSessionRecord?.id || 'adhoc');
    submissionKeyRef.current = key;

    setNowMs(now);
    setSegmentStartedAtMs(now);
    setSessionStartedIso(iso);
    setTimerState('active');
    setSubmitError(null);
    setSubmitSuccess('');
    setWasRecovered(false);

    saveCheckpoint({
      sessionId: activeSessionRecord?.id || null,
      sessionRecord: activeSessionRecord,
      subjectId: selectedSubjectId,
      taskId: selectedTaskId,
      title: sessionTitle,
      plannedMinutes,
      notes,
      timerState: 'active',
      accumulatedElapsedMs: 0,
      segmentStartedAtMs: now,
      sessionStartedIso: iso,
      submissionKey: key,
    });

    // Notify backend best-effort if scheduled session exists
    if (activeSessionRecord?.id) {
      sessionsService
        .updateSession(activeSessionRecord.id, { status: 'in_progress' })
        .catch(() => {});
    }
  }, [
    timerState,
    activeSessionRecord,
    selectedSubjectId,
    selectedTaskId,
    sessionTitle,
    plannedMinutes,
    notes,
    saveCheckpoint,
  ]);

  const pauseSession = useCallback(() => {
    if (timerState !== 'active') return;
    const now = Date.now();
    const delta =
      typeof segmentStartedAtMs === 'number' ? Math.max(0, now - segmentStartedAtMs) : 0;
    const nextAccumulated = accumulatedElapsedMs + delta;

    setNowMs(now);
    setAccumulatedElapsedMs(nextAccumulated);
    setSegmentStartedAtMs(null);
    setTimerState('paused');

    saveCheckpoint({
      timerState: 'paused',
      accumulatedElapsedMs: nextAccumulated,
      segmentStartedAtMs: null,
      notes,
    });
  }, [timerState, segmentStartedAtMs, accumulatedElapsedMs, notes, saveCheckpoint]);

  const resumeSession = useCallback(() => {
    if (timerState !== 'paused') return;
    const now = Date.now();
    setNowMs(now);
    setSegmentStartedAtMs(now);
    setTimerState('active');
    setWasRecovered(false);

    saveCheckpoint({
      timerState: 'active',
      accumulatedElapsedMs,
      segmentStartedAtMs: now,
      notes,
    });
  }, [timerState, accumulatedElapsedMs, notes, saveCheckpoint]);

  const updateNotes = useCallback(
    (nextNotes) => {
      setNotes(nextNotes);
      if (timerState === 'active' || timerState === 'paused') {
        saveCheckpoint({ notes: nextNotes });
      }
    },
    [timerState, saveCheckpoint]
  );

  const completeSession = useCallback(async () => {
    if (submittingLockRef.current || isSubmitting || isSubmitted) return false;

    // Freeze wall-clock elapsed ms immediately
    const now = Date.now();
    const activeDelta =
      timerState === 'active' && typeof segmentStartedAtMs === 'number'
        ? Math.max(0, now - segmentStartedAtMs)
        : 0;
    const finalElapsedMs = accumulatedElapsedMs + activeDelta;

    setNowMs(now);
    setAccumulatedElapsedMs(finalElapsedMs);
    setSegmentStartedAtMs(null);
    if (timerState === 'active') {
      setTimerState('paused');
    }

    submittingLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess('');

    const payload = serializeSessionCompletionPayload({
      elapsedMs: finalElapsedMs,
      plannedMinutes,
      notes,
      startedAtIso: sessionStartedIso || activeSessionRecord?.startsAt || new Date(now - finalElapsedMs).toISOString(),
      endedAtIso: new Date(now).toISOString(),
      subjectId: selectedSubjectId || activeSessionRecord?.subjectId || null,
      taskId: selectedTaskId || activeSessionRecord?.taskId || null,
      title: sessionTitle,
    });

    try {
      if (activeSessionRecord?.id) {
        await sessionsService.completeSession(activeSessionRecord.id, {
          actualMinutes: payload.actualMinutes,
          actualSeconds: payload.actual_seconds,
          notes: payload.notes,
          endsAt: payload.endsAt,
          idempotencyKey: submissionKeyRef.current,
        });
      } else {
        await sessionsService.createFocusSession(payload, {
          idempotencyKey: submissionKeyRef.current,
        });
      }

      setTimerState('completed');
      setIsSubmitted(true);
      setWasRecovered(false);
      focusSessionStorage.clear();
      setSubmitSuccess(
        `Focus session saved (${payload.actualMinutes} min recorded). Calendar, Dashboard, and Study Analytics have been updated.`
      );
      return true;
    } catch (err) {
      // Preserve logged time locally so student never loses their session on API outage
      saveCheckpoint({
        timerState: 'paused',
        accumulatedElapsedMs: finalElapsedMs,
        segmentStartedAtMs: null,
        notes,
        submissionKey: submissionKeyRef.current,
      });
      setSubmitError({
        status: err?.status ?? 0,
        title: err?.title || 'Could not record focus session',
        message:
          err?.message ||
          'Unable to persist your completed focus session right now. Your elapsed time and notes have been preserved locally—retry when the server is available.',
        requestId: err?.requestId || null,
      });
      return false;
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    isSubmitted,
    timerState,
    segmentStartedAtMs,
    accumulatedElapsedMs,
    plannedMinutes,
    notes,
    sessionStartedIso,
    activeSessionRecord,
    selectedSubjectId,
    selectedTaskId,
    sessionTitle,
    saveCheckpoint,
  ]);

  const skipSession = useCallback(async () => {
    if (submittingLockRef.current || isSubmitting || isSubmitted) return false;

    const now = Date.now();
    const activeDelta =
      timerState === 'active' && typeof segmentStartedAtMs === 'number'
        ? Math.max(0, now - segmentStartedAtMs)
        : 0;
    const finalElapsedMs = accumulatedElapsedMs + activeDelta;

    submittingLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (activeSessionRecord?.id) {
        await sessionsService.skipSession(activeSessionRecord.id, {
          notes,
          actualMinutes: Math.floor(finalElapsedMs / 60000),
        });
      }
      setSegmentStartedAtMs(null);
      setTimerState('skipped');
      setIsSubmitted(true);
      setWasRecovered(false);
      focusSessionStorage.clear();
      setSubmitSuccess(
        activeSessionRecord?.id
          ? 'Session marked as skipped. Any linked task remains active in your backlog.'
          : 'Focus session discarded without recording.'
      );
      return true;
    } catch (err) {
      setSubmitError({
        status: err?.status ?? 0,
        title: err?.title || 'Could not skip session',
        message: err?.message || 'Unable to update this session right now. Please try again.',
        requestId: err?.requestId || null,
      });
      return false;
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    isSubmitted,
    timerState,
    segmentStartedAtMs,
    accumulatedElapsedMs,
    activeSessionRecord,
    notes,
  ]);

  const resetForNewAdhocSession = useCallback(() => {
    focusSessionStorage.clear();
    setActiveSessionRecord(null);
    setTimerState('not-started');
    setAccumulatedElapsedMs(0);
    setSegmentStartedAtMs(null);
    setSessionStartedIso(null);
    setNotes('');
    setIsSubmitted(false);
    setSubmitSuccess('');
    setSubmitError(null);
    setWasRecovered(false);
    submissionKeyRef.current = createSessionSubmissionKey('adhoc');
  }, []);

  return {
    scheduledSessions,
    subjects,
    tasks,
    activeSessionRecord,
    selectedSubject,
    selectedTask,
    selectedSubjectId,
    selectedTaskId,
    sessionTitle,
    plannedMinutes,
    notes,
    timerState,
    timerSnapshot,
    wasRecovered,
    isLoading,
    loadNotice,
    isSubmitting,
    isSubmitted,
    submitSuccess,
    submitError,
    setSelectedSubjectId,
    setSelectedTaskId,
    setSessionTitle,
    setPlannedMinutes: (m) => setPlannedMinutes(Math.max(5, Math.min(240, Number(m) || 45))),
    updateNotes,
    selectScheduledSession,
    startSession,
    pauseSession,
    resumeSession,
    completeSession,
    skipSession,
    resetForNewAdhocSession,
    reloadContext: loadSessionContext,
  };
}
