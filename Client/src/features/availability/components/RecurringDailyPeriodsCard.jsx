import { formatTimeDisplay } from '../validations/availabilityValidation';

/**
 * Left 8-column Recurring Daily Periods & Capacity editor matching the Stitch Weekly Availability layout.
 */
export default function RecurringDailyPeriodsCard({
  schedule,
  dayResults,
  timeFormat,
  activeMobileDay,
  mobileShowAll,
  isSaving,
  onSetTimeFormat,
  onToggleDayUnavailable,
  onUpdateWindow,
  onAddWindow,
  onRemoveWindow,
  onUpdateCapacity,
}) {
  return (
    <section
      className="lg:col-span-8 bg-surface border border-border rounded-md overflow-hidden"
      aria-labelledby="recurring-heading"
    >
      <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
        <h2 id="recurring-heading" className="font-headline text-title-md text-primary-navy">
          Recurring daily periods &amp; capacity
        </h2>

        {/* Time Format Switcher (24h / 12h) */}
        <div
          role="group"
          aria-label="Time display format"
          className="inline-flex items-center rounded border border-border bg-surface-subtle p-0.5"
        >
          <button
            type="button"
            aria-pressed={timeFormat === '24h'}
            onClick={() => onSetTimeFormat('24h')}
            className={`h-7 px-2.5 rounded font-label text-label-md transition-colors cursor-pointer ${
              timeFormat === '24h'
                ? 'bg-surface text-primary-navy shadow-xs'
                : 'text-text-secondary hover:text-primary-navy'
            }`}
          >
            24h
          </button>
          <button
            type="button"
            aria-pressed={timeFormat === '12h'}
            onClick={() => onSetTimeFormat('12h')}
            className={`h-7 px-2.5 rounded font-label text-label-md transition-colors cursor-pointer ${
              timeFormat === '12h'
                ? 'bg-surface text-primary-navy shadow-xs'
                : 'text-text-secondary hover:text-primary-navy'
            }`}
          >
            12h
          </button>
        </div>
      </div>

      {/* Desktop Column Headers */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-2.5 bg-surface-subtle border-b border-border">
        <div className="col-span-3 font-label text-label-md text-text-secondary">Day</div>
        <div className="col-span-6 font-label text-label-md text-text-secondary">
          Available Time Blocks
        </div>
        <div className="col-span-3 font-label text-label-md text-text-secondary text-right">
          Daily Capacity
        </div>
      </div>

      {/* Mon–Sun Rows */}
      <div id="days-container" className="divide-y divide-border">
        {schedule.map((day) => {
          const dayValidation = dayResults[day.key] || {
            errors: [],
            invalidIndices: {},
            totalWindowHours: 0,
          };
          const rowVisClass =
            !mobileShowAll && activeMobileDay !== day.key ? 'hidden lg:grid' : 'grid';

          return (
            <div
              key={day.key}
              className={`${rowVisClass} lg:grid-cols-12 gap-4 px-5 py-4 items-start`}
            >
              {/* Day Label & Unavailable Toggle */}
              <div className="lg:col-span-3 flex items-center justify-between lg:flex-col lg:items-start gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-headline text-title-sm text-primary-navy">{day.label}</span>
                  {day.available && (
                    <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
                      {dayValidation.totalWindowHours.toFixed(1)}h
                    </span>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    disabled={isSaving}
                    checked={!day.available}
                    onChange={(event) => onToggleDayUnavailable(day.key, event.target.checked)}
                    className="w-4 h-4 rounded border-border text-primary accent-primary focus:ring-primary"
                  />
                  <span className="font-body text-body-sm text-text-secondary">Unavailable</span>
                </label>
              </div>

              {/* Available Time Blocks */}
              <div className="lg:col-span-6">
                {!day.available ? (
                  <div className="flex items-center gap-2 py-2 px-3 rounded bg-surface-subtle text-text-secondary">
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      event_busy
                    </span>
                    <span className="font-body text-body-sm">Unavailable</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {day.windows.map((win, idx) => {
                      const isInvalid = Boolean(dayValidation.invalidIndices[idx]);
                      const inputBorderClass = isInvalid
                        ? 'border-error bg-soft-red/30'
                        : 'border-border bg-surface';

                      return (
                        <div
                          key={`${day.key}-block-${idx}`}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <label className="sr-only" htmlFor={`avail-${day.key}-start-${idx}`}>
                            {day.label} block {idx + 1} start time
                          </label>
                          <input
                            id={`avail-${day.key}-start-${idx}`}
                            type="time"
                            disabled={isSaving}
                            value={win.start}
                            aria-invalid={isInvalid ? 'true' : undefined}
                            onChange={(event) =>
                              onUpdateWindow(day.key, idx, 'start', event.target.value)
                            }
                            className={`h-9 px-2 rounded border ${inputBorderClass} font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary`}
                          />
                          <span className="font-body text-body-sm text-text-secondary">to</span>
                          <label className="sr-only" htmlFor={`avail-${day.key}-end-${idx}`}>
                            {day.label} block {idx + 1} end time
                          </label>
                          <input
                            id={`avail-${day.key}-end-${idx}`}
                            type="time"
                            disabled={isSaving}
                            value={win.end}
                            aria-invalid={isInvalid ? 'true' : undefined}
                            onChange={(event) =>
                              onUpdateWindow(day.key, idx, 'end', event.target.value)
                            }
                            className={`h-9 px-2 rounded border ${inputBorderClass} font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary`}
                          />

                          {timeFormat === '12h' && !isInvalid && win.start && win.end && (
                            <span className="font-label text-[11px] text-text-secondary bg-surface-subtle px-2 py-0.5 rounded tabular-nums">
                              {formatTimeDisplay(win.start, '12h')} –{' '}
                              {formatTimeDisplay(win.end, '12h')}
                            </span>
                          )}

                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => onRemoveWindow(day.key, idx)}
                            aria-label={`Delete time block ${idx + 1} on ${day.label}`}
                            className="p-1.5 rounded text-text-secondary hover:text-error hover:bg-soft-red/50 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <span
                              className="material-symbols-outlined text-[18px]"
                              aria-hidden="true"
                            >
                              delete
                            </span>
                          </button>
                        </div>
                      );
                    })}

                    <div>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => onAddWindow(day.key)}
                        className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          add
                        </span>
                        <span>Add period</span>
                      </button>
                    </div>

                    {dayValidation.errors.length > 0 && (
                      <div className="flex flex-col gap-0.5 pt-0.5" role="alert">
                        {dayValidation.errors.map((err) => (
                          <p key={err} className="font-body text-body-sm text-error">
                            {err}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Daily Capacity */}
              <div className="lg:col-span-3 flex flex-col lg:items-end">
                {!day.available ? (
                  <span className="font-body text-body-sm text-text-secondary tabular-nums">
                    0 hrs/day
                  </span>
                ) : (
                  <div className="flex items-center lg:justify-end gap-1.5">
                    <label className="sr-only" htmlFor={`avail-${day.key}-cap`}>
                      Daily capacity for {day.label}
                    </label>
                    <input
                      id={`avail-${day.key}-cap`}
                      type="number"
                      min="0.5"
                      max="12"
                      step="0.5"
                      disabled={isSaving}
                      value={day.capacity}
                      onChange={(event) => onUpdateCapacity(day.key, event.target.value)}
                      className="w-16 h-9 px-2 text-center rounded border border-border bg-surface font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                    <span className="font-body text-body-sm text-text-secondary">hrs</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
