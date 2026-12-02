export default function WeeklyStudyHoursCard({ weeklyStudyHours }) {
  const days = weeklyStudyHours?.days || [];
  const dailyGoalHours = Number(weeklyStudyHours?.dailyGoalHours || 0);
  const maxDayHours = Math.max(
    dailyGoalHours > 0 ? dailyGoalHours * 1.15 : 4,
    ...days.map((d) => Number(d.hours || 0)),
    1
  );

  const goalLineBottomPct =
    dailyGoalHours > 0 ? Math.min(92, Math.round((dailyGoalHours / maxDayHours) * 100)) : null;

  return (
    <section
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      aria-labelledby="weekly-chart-heading"
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="weekly-chart-heading" className="font-headline text-title-md text-primary-navy">
            Weekly study hours
          </h2>
          <span className="font-body text-body-sm text-text-secondary tabular-nums">
            {weeklyStudyHours?.dateRangeLabel || 'Current week'}
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-md tabular-nums">
          {Number(weeklyStudyHours?.totalLoggedHours || 0).toFixed(1)}h logged
        </span>
      </header>

      {days.length === 0 ? (
        <div className="py-6 text-center font-body text-body-sm text-text-secondary">
          Complete or schedule study sessions to view your weekly hours chart.
        </div>
      ) : (
        <>
          <div className="pt-2">
            <div className="relative h-40 flex items-end justify-between gap-2 border-b border-border pb-2 px-1">
              {goalLineBottomPct !== null && (
                <div
                  className="absolute inset-x-0 border-t border-dashed border-primary/50 pointer-events-none"
                  style={{ bottom: `${goalLineBottomPct}%` }}
                  aria-hidden="true"
                >
                  <span className="absolute -top-4 right-0 font-label text-label-md text-primary tabular-nums">
                    {dailyGoalHours.toFixed(1)}h goal
                  </span>
                </div>
              )}

              {days.map((day) => {
                const hours = Number(day.hours || 0);
                const heightPct =
                  hours <= 0 ? 6 : Math.max(10, Math.min(100, Math.round((hours / maxDayHours) * 100)));

                let barClass = 'bg-surface-subtle';
                if (day.status === 'today') {
                  barClass = 'bg-primary-navy';
                } else if (day.status === 'completed') {
                  barClass = 'bg-primary';
                } else if (day.status === 'planned') {
                  barClass = 'bg-soft-teal border border-primary/40';
                }

                return (
                  <div
                    key={day.key || day.short}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <span
                      className={`font-label text-label-md tabular-nums ${
                        day.status === 'today' ? 'text-primary-navy' : 'text-text-secondary'
                      }`}
                    >
                      {hours > 0 ? `${hours.toFixed(1)}h` : '0h'}
                    </span>
                    <div
                      className={`w-full max-w-[28px] rounded-t ${barClass}`}
                      style={{ height: `${heightPct}%` }}
                      title={`${day.short}: ${hours.toFixed(1)} hours (${day.status || 'logged'})`}
                    />
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-7 gap-2 pt-1.5 text-center font-label text-label-md text-text-secondary">
              {days.map((day) => (
                <span
                  key={`label-${day.key || day.short}`}
                  className={day.status === 'today' ? 'text-primary-navy font-semibold' : undefined}
                >
                  {day.short}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border font-body text-body-sm text-text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-primary inline-block" aria-hidden="true" />
              Completed hours
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm bg-soft-teal border border-primary/40 inline-block"
                aria-hidden="true"
              />
              Planned hours
            </span>
          </div>
        </>
      )}
    </section>
  );
}
