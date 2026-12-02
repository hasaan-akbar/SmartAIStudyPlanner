import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import ChatComposer from '../components/ChatComposer';
import ChatMessageCard, { StreamingAssistantCard } from '../components/ChatMessageCard';
import ConversationSidebar from '../components/ConversationSidebar';
import { useAIAssistant } from '../hooks/useAIAssistant';

/**
 * Screen 32 — AI Study Assistant (/ai-assistant)
 * Two-pane academic planning advisor integrating securely with the backend AI adapter,
 * persisting conversation context, enforcing server usage quotas, and rendering AI text safely.
 */
export default function AIStudyAssistantPage() {
  const { user } = useAuth();
  const feedEndRef = useRef(null);

  const {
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
    clearSendError,
    reloadWorkspace,
  } = useAIAssistant();

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamingContent, isSending]);

  const usagePillLabel = !usage
    ? 'AI Usage & Quotas'
    : usage.isUnlimited
      ? 'AI Usage: Unlimited'
      : `AI Usage: ${usage.used} / ${usage.limit} prompts`;

  const headerUsageAction = (
    <Link
      to={WORKSPACE_ROUTES.BILLING}
      className={`hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-full border font-label text-label-sm transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
        usage?.isExhausted
          ? 'bg-soft-red border-error/30 text-on-soft-red'
          : 'bg-surface-subtle border-border text-primary-navy hover:bg-background'
      }`}
    >
      <span
        className={`material-symbols-outlined text-[15px] ${
          usage?.isExhausted ? 'text-error' : 'text-primary'
        }`}
        aria-hidden="true"
      >
        data_usage
      </span>
      <span id="header-ai-usage" className="tabular-nums">
        {usagePillLabel}
      </span>
    </Link>
  );

  const contextSummaryText = contextCounts.loaded
    ? `Context: ${contextCounts.subjects} ${
        contextCounts.subjects === 1 ? 'Subject' : 'Subjects'
      } · ${contextCounts.tasks} Due ${contextCounts.tasks === 1 ? 'Task' : 'Tasks'} · ${
        contextCounts.exams
      } Upcoming ${contextCounts.exams === 1 ? 'Exam' : 'Exams'}`
    : 'Context synced from your persisted subjects, tasks, and exams';

  const activeError = sendError || workspaceError;
  const isAuthError = activeError?.status === 401;
  const isQuotaError =
    activeError?.status === 402 ||
    activeError?.code === 'QUOTA_EXCEEDED' ||
    Boolean(usage?.isExhausted);
  const isPlanRestricted =
    activeError?.status === 403 ||
    activeError?.code === 'PLAN_RESTRICTED' ||
    Boolean(usage?.isRestricted);

  return (
    <WorkspaceLayout
      pageTitle="AI Study Assistant"
      pageSubtitle="Academic Planning Advisor"
      hideHeaderSearch
      headerActions={headerUsageAction}
      mainClassName="max-w-none p-0 min-h-[calc(100vh-4rem)]"
    >
      {/* Assistant Two-Pane Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Pane: Conversation History Sidebar */}
        <ConversationSidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          isLoading={isLoadingWorkspace}
          isSending={isSending}
          onNewConversation={startNewConversation}
          onSelectConversation={selectConversation}
        />

        {/* Right Pane: Main Conversation Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-background">
          {/* Conversation Header */}
          <div className="bg-surface border-b border-border px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 min-w-0">
              <h1
                id="thread-title"
                className="font-headline text-title-md text-primary-navy truncate"
              >
                {activeConversation?.title || 'New Conversation'}
              </h1>
              <div className="flex flex-wrap items-center gap-2 font-body text-body-sm text-text-secondary">
                <span className="inline-flex items-center gap-1">
                  <span
                    className="material-symbols-outlined text-[15px] text-primary"
                    aria-hidden="true"
                  >
                    folder_open
                  </span>
                  <span>{contextSummaryText}</span>
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded bg-surface-subtle border border-border font-label text-label-sm text-text-secondary whitespace-nowrap">
              AI Suggestions — Review before applying
            </span>
          </div>

          {/* Context-Aware Message Feed */}
          <div
            id="message-feed"
            className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5 overflow-y-auto"
            aria-live="polite"
          >
            {/* Auth / Quota / Plan-Restricted / Error Banners */}
            {activeError && (
              <div
                role="alert"
                className={`p-4 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isQuotaError || isPlanRestricted
                    ? 'bg-soft-amber border-warning/40 text-on-soft-amber'
                    : 'bg-soft-red border-error/30 text-on-soft-red'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
                      isQuotaError || isPlanRestricted ? 'text-warning' : 'text-error'
                    }`}
                    aria-hidden="true"
                  >
                    {isAuthError
                      ? 'lock'
                      : isQuotaError || isPlanRestricted
                        ? 'workspace_premium'
                        : 'error'}
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-title-sm">{activeError.title}</span>
                    <p className="font-body text-body-sm">{activeError.message}</p>
                    {activeError.requestId && (
                      <span className="font-label text-[11px] opacity-80">
                        Reference ID: <span className="font-mono">{activeError.requestId}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isAuthError ? (
                    <Link
                      to={AUTH_ROUTES.LOGIN}
                      className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md inline-flex items-center"
                    >
                      Sign In Again
                    </Link>
                  ) : isQuotaError || isPlanRestricted ? (
                    <Link
                      to={WORKSPACE_ROUTES.BILLING}
                      className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md inline-flex items-center"
                    >
                      View Plans &amp; Quotas
                    </Link>
                  ) : lastFailedPrompt ? (
                    <button
                      type="button"
                      onClick={retryLastPrompt}
                      className="h-9 px-3.5 rounded bg-surface border border-border text-primary-navy font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer hover:bg-surface-subtle"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        refresh
                      </span>
                      Retry Prompt
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={reloadWorkspace}
                      className="h-9 px-3.5 rounded bg-surface border border-border text-primary-navy font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer hover:bg-surface-subtle"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        refresh
                      </span>
                      Retry
                    </button>
                  )}

                  {sendError && (
                    <button
                      type="button"
                      onClick={clearSendError}
                      aria-label="Dismiss error"
                      className="p-1.5 rounded hover:bg-primary-navy/10 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Loading Thread Skeleton */}
            {isLoadingThread ? (
              <div className="flex flex-col gap-4 animate-pulse" role="status" aria-label="Loading messages">
                <div className="self-end h-16 w-2/3 rounded-md bg-surface-subtle" />
                <div className="self-start h-36 w-full rounded-md bg-surface border border-border" />
              </div>
            ) : messages.length === 0 && !isSending ? (
              <section className="my-auto bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col items-center text-center gap-3">
                <span className="w-11 h-11 rounded-full bg-soft-teal text-primary inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    menu_book
                  </span>
                </span>
                <h2 className="font-headline text-title-md text-primary-navy">
                  Ask your AI Study Assistant
                </h2>
                <p className="font-body text-body-sm text-text-secondary max-w-md text-pretty">
                  Get advisory guidance tailored to your real subjects, open tasks, upcoming exams,
                  and weekly availability. Pick a suggested prompt below or write your own question.
                </p>
              </section>
            ) : (
              messages.map((msg) => (
                <ChatMessageCard
                  key={msg.id}
                  message={msg}
                  userDisplayName={user?.name || 'You'}
                />
              ))
            )}

            {/* Live Loading / Streaming Response Card */}
            {isSending && (
              <StreamingAssistantCard
                streamingContent={streamingContent}
                onStop={stopGenerating}
              />
            )}

            <div ref={feedEndRef} />
          </div>

          {/* Suggested Prompts + Composer */}
          <ChatComposer
            usage={usage}
            isSending={isSending}
            isDisabled={isAuthError}
            onSend={sendPrompt}
            onStop={stopGenerating}
          />
        </div>
      </div>
    </WorkspaceLayout>
  );
}
