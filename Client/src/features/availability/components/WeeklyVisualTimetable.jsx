import { formatTimeDisplay, parseTimeToMinutes } from '../validations/availabilityValidation';

const START_HOUR = 7;
const END_HOUR = 23;
const TOTAL_SPAN_MINUTES = (END_HOUR - START_HOUR) * 60;
const HOUR_TICKS = [7, 10, 13, 16, 19, 22];

/**
 * Reusable desktop visual weekly availability overview timetable (07:00 – 23:00).
 * Shared between Onboarding Weekly Availability (Screen 12) and Workspace Weekly Availability (Screen 25).
 */
export default function WeeklyVisualTimetable({
  schedule,
  dayResults,
  heading = 'Visual weekly overview',
  showUnavailableLegend = false,
  timeFormat = '24h',
}) {
  return (
    <section
      className="hidden lg:flex flex-col gap-3 bg-surface border border-border rounded-md p-5"
      aria-labelledby="overview-heading"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h2 id="overview-heading" className="font-headline text-title-md text-primary-navy">
            {heading}
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
            {formatTimeDisplay('07:00', timeFormat)} – {formatTimeDisplay('23:00', timeFormat)}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-text-secondary">
            <span
              className="w-3 h-3 rounded-sm bg-soft-teal border border-primary inline-block"
              aria-hidden="true"
            />
            {showUnavailableLegend ? 'Available' : 'Available study window'}
          </span>
          {showUnavailableLegend && (
            <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-text-secondary">
              <span
                className="w-3 h-3 rounded-sm bg-surface-subtle border border-border inline-block"
                aria-hidden="true"
              />
              Unavailable
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-text-secondary">
            <span
              className="w-3 h-3 rounded-sm bg-soft-red border border-error inline-block"
              aria-hidden="true"
            />
            {showUnavailableLegend ? 'Conflict' : 'Conflict / Invalid'}
          </span>
        </div>
      </div>

      <div id="visual-timetable" className="border border-border rounded overflow-hidden">
        {/* Header Row */}
        <div className="grid grid-cols-8 bg-surface-subtle border-b border-border">
          <div className="px-3 py-2 font-label text-label-md text-text-secondary">Time</div>
          {schedule.map((day) => (
            <div
              key={day.key}
              className={`px-2 py-2 text-center font-label text-label-md ${
                day.available ? 'text-primary-navy' : 'text-text-secondary'
              }`}
            >
              {day.short}
            </div>
          ))}
        </div>

        {/* Grid Body */}
        <div className="grid grid-cols-8 bg-surface">
          {/* Hour Axis */}
          <div className="relative h-44 border-r border-border bg-background/50">
            {HOUR_TICKS.map((hr) => {
              const topPct = (((hr - START_HOUR) * 60) / TOTAL_SPAN_MINUTES) * 100;
              const rawTick = `${String(hr).padStart(2, '0')}:00`;
              return (
                <span
                  key={hr}
                  className="absolute right-2 -translate-y-1/2 font-label text-label-md text-text-secondary tabular-nums whitespace-nowrap"
                  style={{ top: `${topPct}%` }}
                >
                  {formatTimeDisplay(rawTick, timeFormat)}
                </span>
              );
            })}
          </div>

          {/* Mon–Sun Columns */}
          {schedule.map((day) => {
            const validation = dayResults[day.key] || { invalidIndices: {} };
            return (
              <div
                key={day.key}
                className={`relative h-44 border-r last:border-r-0 border-border ${
                  day.available ? 'bg-surface' : 'bg-surface-subtle/60'
                }`}
              >
                {HOUR_TICKS.map((hr) => {
                  const topPct = (((hr - START_HOUR) * 60) / TOTAL_SPAN_MINUTES) * 100;
                  return (
                    <div
                      key={hr}
                      className="absolute inset-x-0 border-t border-border/50"
                      style={{ top: `${topPct}%` }}
                    />
                  );
                })}

                {!day.available ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-label text-label-md text-text-secondary">Off</span>
                  </div>
                ) : (
                  day.windows.map((win, idx) => {
                    const startMins = parseTimeToMinutes(win.start);
                    const endMins = parseTimeToMinutes(win.end);
                    if (Number.isNaN(startMins) || Number.isNaN(endMins) || endMins <= startMins) {
                      return null;
                    }
                    const clampedStart = Math.max(
                      START_HOUR * 60,
                      Math.min(END_HOUR * 60, startMins)
                    );
                    const clampedEnd = Math.max(
                      START_HOUR * 60,
                      Math.min(END_HOUR * 60, endMins)
                    );
                    if (clampedEnd <= clampedStart) return null;

                    const topPct = ((clampedStart - START_HOUR * 60) / TOTAL_SPAN_MINUTES) * 100;
                    const heightPct = ((clampedEnd - clampedStart) / TOTAL_SPAN_MINUTES) * 100;
                    const isErr = Boolean(validation.invalidIndices[idx]);

                    return (
                      <div
                        key={`${day.key}-${idx}`}
                        title={`${day.label}: ${formatTimeDisplay(win.start, timeFormat)} – ${formatTimeDisplay(win.end, timeFormat)}`}
                        className={`absolute inset-x-1 rounded-sm border px-1 py-0.5 overflow-hidden ${
                          isErr
                            ? 'bg-soft-red border-error text-on-soft-red'
                            : 'bg-soft-teal border-primary text-primary-navy'
                        }`}
                        style={{ top: `${topPct}%`, height: `${heightPct}%` }}
                      >
                        <span className="block font-label text-label-md leading-tight truncate tabular-nums">
                          {formatTimeDisplay(win.start, timeFormat)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
