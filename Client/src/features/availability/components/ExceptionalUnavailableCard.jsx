import { useState } from 'react';
import { formatTimeDisplay } from '../validations/availabilityValidation';

function getTodayIsoDate() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Right 4-column Exceptional Unavailable Periods manager matching the Stitch reference.
 */
export default function ExceptionalUnavailableCard({
  exceptions,
  timeFormat,
  isSaving,
  onAddException,
  onRemoveException,
}) {
  const [date, setDate] = useState(() => getTodayIsoDate());
  const [start, setStart] = useState('14:00');
  const [end, setEnd] = useState('17:00');
  const [reason, setReason] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = onAddException({ date, start, end, reason });
    if (!result.isValid) {
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    setReason('');
  };

  return (
    <aside
      className="lg:col-span-4 bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      aria-labelledby="exceptions-heading"
    >
      <header className="flex flex-col gap-0.5 pb-3 border-b border-border">
        <h2 id="exceptions-heading" className="font-headline text-title-md text-primary-navy">
          Exceptional unavailable periods
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          Block specific dates or appointments without changing your weekly template.
        </p>
      </header>

      <ul id="exceptions-list" className="flex flex-col gap-2.5">
        {exceptions.length === 0 ? (
          <li className="p-3 rounded bg-background border border-border font-body text-body-sm text-text-secondary">
            No exceptional unavailable periods set.
          </li>
        ) : (
          exceptions.map((ex) => (
            <li
              key={ex.id}
              className="p-3 rounded bg-background border border-border flex items-start justify-between gap-2"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-headline text-title-sm text-primary-navy truncate">
                  {ex.reason}
                </span>
                <span className="font-body text-body-sm text-text-secondary tabular-nums">
                  {ex.date} · {formatTimeDisplay(ex.start, timeFormat)}–
                  {formatTimeDisplay(ex.end, timeFormat)}
                </span>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => onRemoveException(ex.id)}
                aria-label={`Remove exception ${ex.reason} on ${ex.date}`}
                className="p-1 rounded text-text-secondary hover:text-error shrink-0 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  close
                </span>
              </button>
            </li>
          ))
        )}
      </ul>

      <form
        id="exception-form"
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-3 pt-3 border-t border-border"
      >
        <span className="font-label text-label-md text-primary-navy">Add unavailable period</span>

        <div className="flex flex-col gap-1">
          <label htmlFor="ex-date" className="sr-only">
            Exception date
          </label>
          <input
            id="ex-date"
            type="date"
            disabled={isSaving}
            value={date}
            aria-invalid={fieldErrors.date ? 'true' : undefined}
            onChange={(e) => {
              setDate(e.target.value);
              if (fieldErrors.date || fieldErrors.time) setFieldErrors({});
            }}
            className={`w-full h-9 px-2.5 rounded border bg-surface font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
              fieldErrors.date ? 'border-error bg-soft-red/25' : 'border-border'
            }`}
          />
          {fieldErrors.date && (
            <p className="font-body text-[12px] text-error" role="alert">
              {fieldErrors.date}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="ex-start" className="sr-only">
                Start time
              </label>
              <input
                id="ex-start"
                type="time"
                disabled={isSaving}
                value={start}
                aria-invalid={fieldErrors.time ? 'true' : undefined}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (fieldErrors.time) setFieldErrors((prev) => ({ ...prev, time: '' }));
                }}
                className={`w-full h-9 px-2 rounded border bg-surface font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                  fieldErrors.time ? 'border-error bg-soft-red/25' : 'border-border'
                }`}
              />
            </div>
            <div>
              <label htmlFor="ex-end" className="sr-only">
                End time
              </label>
              <input
                id="ex-end"
                type="time"
                disabled={isSaving}
                value={end}
                aria-invalid={fieldErrors.time ? 'true' : undefined}
                onChange={(e) => {
                  setEnd(e.target.value);
                  if (fieldErrors.time) setFieldErrors((prev) => ({ ...prev, time: '' }));
                }}
                className={`w-full h-9 px-2 rounded border bg-surface font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                  fieldErrors.time ? 'border-error bg-soft-red/25' : 'border-border'
                }`}
              />
            </div>
          </div>
          {fieldErrors.time && (
            <p className="font-body text-[12px] text-error" role="alert">
              {fieldErrors.time}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="ex-reason" className="sr-only">
            Reason
          </label>
          <input
            id="ex-reason"
            type="text"
            maxLength={120}
            disabled={isSaving}
            value={reason}
            placeholder="Reason (e.g., Lab shift, Doctor)"
            aria-invalid={fieldErrors.reason ? 'true' : undefined}
            onChange={(e) => {
              setReason(e.target.value);
              if (fieldErrors.reason) setFieldErrors((prev) => ({ ...prev, reason: '' }));
            }}
            className={`w-full h-9 px-2.5 rounded border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
              fieldErrors.reason ? 'border-error bg-soft-red/25' : 'border-border'
            }`}
          />
          {fieldErrors.reason && (
            <p className="font-body text-[12px] text-error" role="alert">
              {fieldErrors.reason}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            event_busy
          </span>
          <span>Add unavailable block</span>
        </button>
      </form>
    </aside>
  );
}
