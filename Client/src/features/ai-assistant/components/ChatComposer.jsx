import { useRef, useState } from 'react';
import {
  MAX_PROMPT_LENGTH,
  SUGGESTED_ACADEMIC_PROMPTS,
  validateAssistantPrompt,
} from '../validations/assistantUtils';

/**
 * Reusable AI Study Assistant Prompt Composer matching the Stitch bottom composer bar.
 */
export default function ChatComposer({
  usage,
  isSending,
  isDisabled,
  initialDraft = '',
  onSend,
  onStop,
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [localError, setLocalError] = useState('');
  const textareaRef = useRef(null);

  const isQuotaBlocked = Boolean(usage?.isExhausted || usage?.isRestricted);
  const inputDisabled = Boolean(isDisabled || isQuotaBlocked);

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (isSending || inputDisabled) return;

    const check = validateAssistantPrompt(draft);
    if (!check.isValid) {
      setLocalError(check.error);
      return;
    }

    setLocalError('');
    const textToSend = check.value;
    setDraft('');
    const ok = await onSend(textToSend);
    if (!ok) {
      // Restore draft cleanly so student never loses their typed question
      setDraft(textToSend);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  const handleSelectChip = (promptText) => {
    if (inputDisabled || isSending) return;
    setDraft(promptText);
    setLocalError('');
    textareaRef.current?.focus();
  };

  const usageNote = !usage
    ? 'Usage quota enforced by backend'
    : usage.isUnlimited
      ? `${usage.used} prompts used (Unlimited plan)`
      : `${usage.used} of ${usage.limit} prompts used`;

  return (
    <div className="bg-surface border-t border-border px-4 sm:px-6 py-4">
      <div className="w-full max-w-3xl mx-auto flex flex-col gap-3">
        {/* Suggested Academic Prompts */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Suggested academic prompts"
        >
          {SUGGESTED_ACADEMIC_PROMPTS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={inputDisabled || isSending}
              onClick={() => handleSelectChip(chip)}
              className="px-3 py-1.5 rounded-full bg-surface-subtle border border-border text-primary-navy hover:bg-soft-teal/40 font-label text-label-sm transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Composer Form */}
        <form
          id="assistant-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5"
        >
          <div className="flex-1 flex flex-col gap-1">
            <label htmlFor="assistant-input" className="sr-only">
              Ask the AI Study Assistant
            </label>
            <textarea
              ref={textareaRef}
              id="assistant-input"
              rows={2}
              maxLength={MAX_PROMPT_LENGTH + 50}
              disabled={inputDisabled}
              value={draft}
              onKeyDown={handleKeyDown}
              onChange={(event) => {
                setDraft(event.target.value);
                if (localError) setLocalError('');
              }}
              placeholder={
                isQuotaBlocked
                  ? 'Prompt quota reached or plan restricted. Upgrade to continue asking questions.'
                  : 'Ask about your assignments, upcoming exams, or study schedule...'
              }
              className="w-full rounded border border-border bg-background text-on-surface font-body text-body-md px-3.5 py-2.5 resize-none focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {localError && (
              <span className="font-body text-[12px] text-error" role="alert">
                {localError}
              </span>
            )}
          </div>

          {isSending ? (
            <button
              type="button"
              onClick={onStop}
              className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary-navy text-on-primary-navy hover:bg-error font-label text-label-lg transition-colors shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                stop_circle
              </span>
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={inputDisabled || !draft.trim()}
              className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>Send</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                send
              </span>
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-text-secondary">
          <span>
            AI responses are advisory suggestions based on your persisted subjects, tasks, and
            availability.
          </span>
          <span id="composer-usage-note" className="tabular-nums">
            {draft.length > MAX_PROMPT_LENGTH - 200
              ? `${draft.length} / ${MAX_PROMPT_LENGTH} chars · ${usageNote}`
              : usageNote}
          </span>
        </div>
      </div>
    </div>
  );
}
