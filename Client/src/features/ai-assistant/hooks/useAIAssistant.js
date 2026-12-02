import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { examsService } from '../../exams/services/examsService';
import { subjectsService } from '../../subjects/services/subjectsService';
import { tasksService } from '../../tasks/services/tasksService';
import { aiAssistantService } from '../services/aiAssistantService';
import { validateAssistantPrompt } from '../validations/assistantUtils';

/**
 * State & secure backend integration hook for Screen 32 — AI Study Assistant.
 * Loads persisted conversations, server-enforced AI usage quotas, and live academic context;
 * handles message submission, streaming updates, abort, error retry, and quota/plan restrictions.
 */
export function useAIAssistant() {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [usage, setUsage] = useState(null);
  const [contextCounts, setContextCounts] = useState({
    subjects: 0,
    tasks: 0,
    exams: 0,
    loaded: false,
  });

  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(true);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [workspaceError, setWorkspaceError] = useState(null);

  const [isSending, setIsSending] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [sendError, setSendError] = useState(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');

  const initAbortRef = useRef(null);
  const sendAbortRef = useRef(null);
  const sendingLockRef = useRef(false);

  const loadInitialData = useCallback(async () => {
    if (initAbortRef.current) initAbortRef.current.abort();
    const controller = new AbortController();
    initAbortRef.current = controller;

    setIsLoadingWorkspace(true);
    setWorkspaceError(null);

    try {
      const [convRes, usageRes, subjectsRes, tasksRes, examsRes] = await Promise.allSettled([
        aiAssistantService.listConversations({ signal: controller.signal }),
        aiAssistantService.fetchUsageQuota({ signal: controller.signal }),
        subjectsService.listSubjects({ signal: controller.signal }),
        tasksService.listTasks({ signal: controller.signal }),
        examsService.listExams({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      const subjectsList =
        subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)
          ? subjectsRes.value.subjects.filter((s) => s.status !== 'archived')
          : [];
      const tasksList =
        tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)
          ? tasksRes.value.filter((t) => !t.isCompleted)
          : [];
      const examsList =
        examsRes.status === 'fulfilled' && Array.isArray(examsRes.value)
          ? examsRes.value.filter((e) => !e.isPast)
          : [];

      setContextCounts({
        subjects: subjectsList.length,
        tasks: tasksList.length,
        exams: examsList.length,
        loaded:
          subjectsRes.status === 'fulfilled' ||
          tasksRes.status === 'fulfilled' ||
          examsRes.status === 'fulfilled',
      });

      if (usageRes.status === 'fulfilled' && usageRes.value) {
        setUsage(usageRes.value);
      } else if (usageRes.status === 'rejected' && !usageRes.reason?.isCanceled) {
        if (usageRes.reason?.status === 401 || usageRes.reason?.status === 403) {
          setWorkspaceError(usageRes.reason);
        }
      }

      if (convRes.status === 'fulfilled') {
        const list = convRes.value || [];
        setConversations(list);
        if (list.length > 0) {
          setActiveConversationId(list[0].id);
          if (list[0].messages.length > 0) {
            setMessages(list[0].messages);
          } else {
            try {
              const detail = await aiAssistantService.fetchConversationMessages(list[0].id, {
                signal: controller.signal,
              });
              if (!controller.signal.aborted) {
                setMessages(detail.messages || []);
              }
            } catch {
              // Keep thread header visible; user can retry or start new conversation
            }
          }
        }
      } else if (!convRes.reason?.isCanceled) {
        setWorkspaceError(convRes.reason);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingWorkspace(false);
      }
    }
  }, []);

  useEffect(() => {
    loadInitialData();
    return () => {
      if (initAbortRef.current) initAbortRef.current.abort();
      if (sendAbortRef.current) sendAbortRef.current.abort();
    };
  }, [loadInitialData]);

  const selectConversation = useCallback(async (conversationId) => {
    if (!conversationId || conversationId === activeConversationId) return;
    if (sendAbortRef.current) sendAbortRef.current.abort();

    setActiveConversationId(conversationId);
    setSendError(null);
    setLastFailedPrompt('');
    setStreamingContent('');
    setIsLoadingThread(true);

    const controller = new AbortController();
    initAbortRef.current = controller;

    try {
      const detail = await aiAssistantService.fetchConversationMessages(conversationId, {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setMessages(detail.messages || []);
      }
    } catch (err) {
      if (!err?.isCanceled && !controller.signal.aborted) {
        setSendError(err);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingThread(false);
      }
    }
  }, [activeConversationId]);

  const startNewConversation = useCallback(() => {
    if (sendAbortRef.current) sendAbortRef.current.abort();
    setActiveConversationId(null);
    setMessages([]);
    setSendError(null);
    setLastFailedPrompt('');
    setStreamingContent('');
    setIsSending(false);
    sendingLockRef.current = false;
  }, []);

  const stopGenerating = useCallback(() => {
    if (sendAbortRef.current) {
      sendAbortRef.current.abort();
      sendAbortRef.current = null;
    }
    sendingLockRef.current = false;
    setIsSending(false);
    setStreamingContent('');
  }, []);

  const sendPrompt = useCallback(
    async (rawText) => {
      if (sendingLockRef.current || isSending) return false;
      const check = validateAssistantPrompt(rawText);
      if (!check.isValid) {
        setSendError({
          status: 400,
          code: 'VALIDATION_ERROR',
          title: 'Invalid prompt',
          message: check.error,
        });
        return false;
      }

      if (usage?.isExhausted) {
        setSendError({
          status: 402,
          code: 'QUOTA_EXCEEDED',
          title: 'AI prompt quota reached',
          message:
            'You have used all available AI prompts for your current period. Upgrade your plan for higher limits.',
        });
        return false;
      }

      const promptText = check.value;
      const tempUserMsg = {
        id: `local-user-${Date.now()}`,
        role: 'user',
        content: promptText,
        createdAt: new Date().toISOString(),
      };

      const controller = new AbortController();
      sendAbortRef.current = controller;
      sendingLockRef.current = true;

      setIsSending(true);
      setStreamingContent('');
      setSendError(null);
      setLastFailedPrompt('');
      setMessages((prev) => [...prev, tempUserMsg]);

      try {
        const result = await aiAssistantService.sendMessage({
          conversationId: activeConversationId,
          message: promptText,
          contextSummary: contextCounts.loaded
            ? {
                subjects_count: contextCounts.subjects,
                due_tasks_count: contextCounts.tasks,
                upcoming_exams_count: contextCounts.exams,
              }
            : undefined,
          signal: controller.signal,
          onStreamChunk: (partial) => {
            setStreamingContent(partial);
          },
        });

        if (controller.signal.aborted) return false;

        if (result.assistantMessage) {
          setMessages((prev) => [...prev, result.assistantMessage]);
        }

        if (result.usage) {
          setUsage(result.usage);
        } else if (usage && !usage.isUnlimited) {
          const nextUsed = usage.used + 1;
          setUsage({
            ...usage,
            used: nextUsed,
            remaining: usage.limit !== null ? Math.max(0, usage.limit - nextUsed) : null,
            isExhausted: usage.limit !== null && nextUsed >= usage.limit,
          });
        }

        if (result.conversationId) {
          setActiveConversationId(result.conversationId);
          setConversations((prev) => {
            const exists = prev.some((c) => c.id === result.conversationId);
            if (exists) {
              return prev.map((c) =>
                c.id === result.conversationId
                  ? {
                      ...c,
                      title: result.conversationTitle || c.title,
                      updatedAt: new Date().toISOString(),
                      messageCount: (c.messageCount || 0) + 2,
                    }
                  : c
              );
            }
            return [
              {
                id: result.conversationId,
                title: result.conversationTitle || promptText.slice(0, 48),
                updatedAt: new Date().toISOString(),
                messageCount: 2,
                messages: [],
              },
              ...prev,
            ];
          });
        }

        return true;
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return false;
        // Remove optimistic user message so retry doesn't duplicate it, and preserve prompt text
        setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
        setLastFailedPrompt(promptText);
        setSendError({
          status: err?.status ?? 0,
          code: err?.code || 'AI_SEND_FAILED',
          title: err?.title || 'Could not reach AI Study Assistant',
          message:
            err?.message ||
            'Unable to send your message to the secure AI backend right now. Your prompt has been preserved.',
          requestId: err?.requestId || null,
        });
        return false;
      } finally {
        sendingLockRef.current = false;
        setIsSending(false);
        setStreamingContent('');
      }
    },
    [isSending, usage, activeConversationId, contextCounts]
  );

  const retryLastPrompt = useCallback(() => {
    if (!lastFailedPrompt) return false;
    return sendPrompt(lastFailedPrompt);
  }, [lastFailedPrompt, sendPrompt]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  return {
    conversations,
    activeConversation,
    activeConversationId,
    messages,
    usage,
    contextCounts,
    isLoadingWorkspace,
    isLoadingThread,
    workspaceError,
    isSending,
    streamingContent,
    sendError,
    lastFailedPrompt,
    selectConversation,
    startNewConversation,
    stopGenerating,
    sendPrompt,
    retryLastPrompt,
    clearSendError: () => setSendError(null),
    reloadWorkspace: loadInitialData,
  };
}
