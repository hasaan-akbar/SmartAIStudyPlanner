import { formatConversationDate } from '../validations/assistantUtils';

/**
 * Reusable Conversation History Sidebar matching the Stitch AI Study Assistant left pane.
 */
export default function ConversationSidebar({
  conversations,
  activeConversationId,
  isLoading,
  isSending,
  onNewConversation,
  onSelectConversation,
}) {
  return (
    <section
      className="w-full lg:w-72 bg-surface border-b lg:border-b-0 lg:border-r border-border p-4 flex flex-col gap-4 shrink-0"
      aria-label="Conversation history"
    >
      <button
        id="new-chat-btn"
        type="button"
        disabled={isSending}
        onClick={onNewConversation}
        className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-55 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          add
        </span>
        <span>New Conversation</span>
      </button>

      <div className="flex flex-col gap-1.5 min-h-0 flex-1 overflow-y-auto">
        <span className="px-2 font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Recent conversations
        </span>

        {isLoading ? (
          <div className="flex flex-col gap-2 px-1 pt-1 animate-pulse" aria-label="Loading conversations">
            <div className="h-12 rounded bg-surface-subtle" />
            <div className="h-12 rounded bg-surface-subtle" />
            <div className="h-12 rounded bg-surface-subtle" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-3 font-body text-body-sm text-text-secondary">
            No saved conversations yet. Start a new thread to ask about your subjects, tasks, or
            study routine.
          </p>
        ) : (
          <nav id="history-list" className="flex flex-col gap-1" aria-label="Past conversations">
            {conversations.map((thread) => {
              const isActive = thread.id === activeConversationId;
              const dateLabel = formatConversationDate(thread.updatedAt);
              const msgLabel = `${thread.messageCount || 0} ${
                thread.messageCount === 1 ? 'message' : 'messages'
              }`;

              return (
                <button
                  key={thread.id}
                  type="button"
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => onSelectConversation(thread.id)}
                  className={`text-left px-3 py-2.5 rounded flex flex-col gap-0.5 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    isActive
                      ? 'bg-soft-teal/40 border-l-2 border-primary'
                      : 'hover:bg-surface-subtle'
                  }`}
                >
                  <span className="font-label text-label-md text-primary-navy truncate">
                    {thread.title}
                  </span>
                  <span className="font-body text-body-sm text-text-secondary truncate tabular-nums">
                    {dateLabel} · {msgLabel}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </section>
  );
}
