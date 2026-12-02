import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { formatSessionTimeRange24h } from '../validations/planReviewUtils';

/**
 * Right 4-column Scheduling Rationale & Unscheduled Tasks Inspector
 * matching the Stitch Generated Study Plan Review reference.
 */
export default function PlanReviewInspector({ plan, selectedSession, conflictAnalysis }) {
  const unscheduledItems = plan?.unscheduledItems || [];
  const rationaleHighlights = plan?.rationaleHighlights || [];

  const sessionConflict = selectedSession
    ? conflictAnalysis.conflicts.find((c) => c.sessionId === selectedSession.id)
    : null;

  return (
    <aside
      className="lg:col-span-4 flex flex-col gap-6"
      aria-label="Scheduling rationale and unscheduled tasks"
    >
      {/* Selected Session Rationale Card */}
      <section
        className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3"
        aria-labelledby="rationale-heading"
      >
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            psychology
          </span>
          <h2 id="rationale-heading" className="font-headline text-title-md text-primary-navy">
            Scheduling rationale
          </h2>
        </div>

        {selectedSession ? (
          <div
            id="selected-rationale-box"
            className={`p-3.5 rounded border flex flex-col gap-1.5 ${
              sessionConflict
                ? 'bg-soft-red/50 border-error/30'
                : 'bg-soft-teal/40 border-primary/20'
            }`}
          >
            <span
              id="rationale-session-title"
              className="font-label text-label-md text-primary-navy font-semibold"
            >
              {selectedSession.title} ({formatSessionTimeRange24h(selectedSession.startsAt, selectedSession.endsAt)})
            </span>
            <p
              id="rationale-session-why"
              className="font-body text-body-sm text-text-secondary text-pretty"
            >
              {sessionConflict
                ? sessionConflict.message
                : selectedSession.rationale ||
                  `Scheduled for ${selectedSession.subjectLabel} (${selectedSession.plannedMinutes} min) within your declared weekly availability and priority order.`}
            </p>
          </div>
        ) : (
          <div className="p-3.5 rounded bg-background border border-border font-body text-body-sm text-text-secondary">
            Select any study session block on the schedule to inspect why it was placed in that slot.
          </div>
        )}

        {rationaleHighlights.length > 0 && (
          <div className="flex flex-col gap-2.5 pt-1">
            <h3 className="font-label text-label-md text-text-secondary">
              Why key tasks were prioritized
            </h3>
            <ul className="flex flex-col gap-2.5 font-body text-body-sm text-text-secondary">
              {rationaleHighlights.map((item, idx) => (
                <li key={`${item.label}-${idx}`} className="flex items-start gap-2">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${
                      idx === 0 ? 'bg-error' : idx === 1 ? 'bg-primary' : 'bg-primary-navy'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-medium text-primary-navy">{item.label}:</strong>{' '}
                    {item.detail}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Unscheduled Tasks Card */}
      <section
        className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
        aria-labelledby="unscheduled-heading"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-[18px] text-text-secondary"
              aria-hidden="true"
            >
              pending_actions
            </span>
            <h2 id="unscheduled-heading" className="font-headline text-title-md text-primary-navy">
              Unscheduled tasks
            </h2>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-subtle font-label text-label-md tabular-nums">
            {unscheduledItems.length}
          </span>
        </div>

        {unscheduledItems.length === 0 ? (
          <p className="font-body text-body-sm text-text-secondary">
            All prioritized tasks fit within your configured study capacity and weekly availability.
          </p>
        ) : (
          <>
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              These items were left out to stay within your daily study cap and blocked availability
              windows:
            </p>
            <ul className="flex flex-col gap-2.5">
              {unscheduledItems.map((item) => (
                <li
                  key={item.id}
                  className="p-3 rounded border border-border bg-background/50 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body text-body-sm font-medium text-primary-navy">
                      {item.title}
                    </span>
                    {item.estimatedMinutes > 0 && (
                      <span className="font-label text-label-md text-text-secondary tabular-nums shrink-0">
                        {(item.estimatedMinutes / 60).toFixed(1)}h
                      </span>
                    )}
                  </div>
                  {(item.subjectLabel || item.dueLabel) && (
                    <span className="inline-flex items-center gap-1.5 font-label text-label-md text-primary-navy">
                      <span className="w-2 h-2 rounded-full bg-warning shrink-0" aria-hidden="true" />
                      <span>
                        {[item.subjectLabel, item.dueLabel].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  )}
                  <span className="font-body text-body-sm text-text-secondary">{item.reason}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <Link
          to={WORKSPACE_ROUTES.PLANNER}
          className="inline-flex items-center justify-center h-9 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
        >
          Adjust capacity &amp; constraints
        </Link>
      </section>
    </aside>
  );
}
