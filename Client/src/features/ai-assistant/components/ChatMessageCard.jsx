import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  formatMessageTimestamp,
  parseSafeAssistantContent,
} from '../validations/assistantUtils';

function SafeInlineRuns({ runs }) {
  return runs.map((run, idx) => {
    if (run.type === 'bold') {
      return (
        <strong key={idx} className="font-semibold text-primary-navy">
          {run.text}
        </strong>
      );
    }
    if (run.type === 'code') {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-surface-subtle font-mono text-[12px] text-primary-navy"
        >
          {run.text}
        </code>
      );
    }
    return <span key={idx}>{run.text}</span>;
  });
}

function SafeAssistantBody({ content }) {
  const blocks = parseSafeAssistantContent(content);
  if (blocks.length === 0) return null;

  return (
    <div className="flex flex-col gap-2.5 font-body text-body-md text-primary-navy">
      {blocks.map((block, idx) => {
        if (block.type === 'ordered-list') {
          return (
            <ol
              key={`ol-${idx}`}
              className="list-decimal pl-5 flex flex-col gap-2 text-body-sm text-text-secondary"
            >
              {block.items.map((itemRuns, itemIdx) => (
                <li key={itemIdx}>
                  <SafeInlineRuns runs={itemRuns} />
                </li>
              ))}
            </ol>
          );
        }
        if (block.type === 'unordered-list') {
          return (
            <ul
              key={`ul-${idx}`}
              className="list-disc pl-5 flex flex-col gap-2 text-body-sm text-text-secondary"
            >
              {block.items.map((itemRuns, itemIdx) => (
                <li key={itemIdx}>
                  <SafeInlineRuns runs={itemRuns} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={`p-${idx}`} className="text-pretty">
            <SafeInlineRuns runs={block.runs} />
          </p>
        );
      })}
    </div>
  );
}

/**
 * Reusable Chat Message Card (User bubble + Restrained Academic Assistant card)
 * with strictly safe React rendering (zero dangerouslySetInnerHTML).
 */
export default function ChatMessageCard({ message, userDisplayName = 'You' }) {
  const timestamp = formatMessageTimestamp(message.createdAt);

  if (message.role === 'user') {
    return (
      <article className="self-end max-w-[90%] sm:max-w-[80%] bg-primary-navy text-on-primary-navy rounded-md px-4 py-3 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <span className="font-label text-label-sm text-on-primary-navy/80">
            {userDisplayName}
          </span>
          <span className="font-label text-label-sm text-on-primary-navy/75 tabular-nums">
            {timestamp}
          </span>
        </div>
        <p className="font-body text-body-md text-on-primary-navy whitespace-pre-wrap break-words">
          {message.content}
        </p>
      </article>
    );
  }

  return (
    <article className="self-start w-full bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-soft-teal text-primary shrink-0">
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              menu_book
            </span>
          </span>
          <span className="font-headline text-title-sm text-primary-navy">Study Assistant</span>
          <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
            AI Suggestion
          </span>
        </div>
        <span className="font-label text-label-sm text-text-secondary tabular-nums">
          {timestamp}
        </span>
      </div>

      <SafeAssistantBody content={message.content} />

      <div className="pt-2.5 border-t border-border flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-text-secondary">
        <span>
          AI-generated recommendation — verify deadlines and adjust blocks in your Study Planner.
        </span>
        <div className="flex items-center gap-3 shrink-0">
          {message.recommendationId && (
            <Link
              to={`${WORKSPACE_ROUTES.AI_RECOMMENDATIONS}/${encodeURIComponent(
                message.recommendationId
              )}`}
              className="font-label text-label-sm text-primary hover:text-primary-navy whitespace-nowrap"
            >
              Inspect Recommendation →
            </Link>
          )}
          <Link
            to={WORKSPACE_ROUTES.PLANNER}
            className="font-label text-label-sm text-primary hover:text-primary-navy whitespace-nowrap"
          >
            Open Study Planner →
          </Link>
        </div>
      </div>
    </article>
  );
}

export function StreamingAssistantCard({ streamingContent, onStop }) {
  return (
    <article
      className="self-start w-full bg-surface border border-primary/40 rounded-md p-5 flex flex-col gap-3"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-soft-teal text-primary shrink-0">
            <span className="material-symbols-outlined text-[15px] animate-spin" aria-hidden="true">
              progress_activity
            </span>
          </span>
          <span className="font-headline text-title-sm text-primary-navy">Study Assistant</span>
          <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
            {streamingContent ? 'Streaming response...' : 'Thinking...'}
          </span>
        </div>

        <button
          type="button"
          onClick={onStop}
          className="h-7 px-2.5 rounded border border-border bg-surface text-text-secondary hover:text-error hover:border-error/40 font-label text-label-sm cursor-pointer"
        >
          Stop
        </button>
      </div>

      {streamingContent ? (
        <SafeAssistantBody content={streamingContent} />
      ) : (
        <div className="flex flex-col gap-2 animate-pulse py-1">
          <div className="h-4 w-3/4 rounded bg-surface-subtle" />
          <div className="h-4 w-1/2 rounded bg-surface-subtle" />
        </div>
      )}
    </article>
  );
}
