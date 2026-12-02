import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  AnalyticsErrorState,
  AnalyticsInsufficientHistoryState,
  AnalyticsLoadingSkeleton,
} from '../components/AnalyticsStates';
import {
  AnalyticsSummaryCards,
  PlannedVsActualChart,
  ProductivityInsightsCard,
  SubjectDistributionCard,
  WeeklyHistoryTable,
  WeeklyHoursTrendChart,
} from '../components/AnalyticsVisualizations';
import { useProgressAnalytics } from '../hooks/useProgressAnalytics';
import { ANALYTICS_RANGE_OPTIONS } from '../validations/analyticsUtils';

/**
 * Screen 34 — Progress & Study Analytics (`/analytics`).
 * Displays honest, backend-persisted study metrics, Recharts visualizations,
 * date-range filtering (7d / 30d / Semester), and an insufficient-history empty state.
 */
export default function ProgressAnalyticsPage() {
  const {
    rangeKey,
    rangeBounds,
    analytics,
    hasSufficientHistory,
    isLoading,
    loadError,
    setRangeKey,
    reloadAnalytics,
  } = useProgressAnalytics();

  const activeRangeLabel = analytics?.rangeLabel || rangeBounds.label;

  return (
    <WorkspaceLayout
      pageTitle="Analytics"
      pageSubtitle="Recorded Study History & Progress"
      hideHeaderSearch
      mainClassName="max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading + Date Range Selector */}
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">
            Progress &amp; Study Analytics
          </h1>
          <p className="font-body text-body-md text-text-secondary">
            Metrics calculated from your completed focus sessions and task logs for{' '}
            <span
              id="active-range-text"
              className="font-medium text-primary-navy tabular-nums"
            >
              {activeRangeLabel}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            className="inline-flex p-1 rounded bg-surface-subtle border border-border"
            role="tablist"
            aria-label="Date range"
          >
            {ANALYTICS_RANGE_OPTIONS.map((option) => {
              const isSelected = option.key === rangeKey;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setRangeKey(option.key)}
                  className={
                    isSelected
                      ? 'h-8 px-2.5 rounded bg-surface text-primary-navy font-label text-label-md shadow-sm whitespace-nowrap transition-colors duration-state-change'
                      : 'h-8 px-2.5 rounded text-text-secondary hover:text-primary-navy font-label text-label-md whitespace-nowrap transition-colors duration-state-change'
                  }
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Analytics Body */}
      {isLoading ? (
        <AnalyticsLoadingSkeleton />
      ) : loadError ? (
        <AnalyticsErrorState error={loadError} onRetry={reloadAnalytics} />
      ) : !hasSufficientHistory || !analytics ? (
        <AnalyticsInsufficientHistoryState
          completedSessions={analytics?.summary?.completedSessions ?? 0}
          rangeKey={rangeKey}
          rangeLabel={activeRangeLabel}
          onSelectSemester={() => setRangeKey('sem')}
        />
      ) : (
        <div id="populated-analytics" className="flex flex-col gap-6">
          <AnalyticsSummaryCards summary={analytics.summary} rangeLabel={activeRangeLabel} />

          {/* Charts Row 1: Weekly Study Hours Trend + Subject-wise Distribution */}
          <section
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            aria-label="Study trends and subject distribution"
          >
            <WeeklyHoursTrendChart
              weeklyTrend={analytics.weeklyTrend}
              rangeLabel={activeRangeLabel}
            />
            <SubjectDistributionCard
              subjectDistribution={analytics.subjectDistribution}
              totalHours={analytics.summary.totalHours}
              completedSessions={analytics.summary.completedSessions}
              rangeLabel={activeRangeLabel}
            />
          </section>

          {/* Charts Row 2: Planned vs. Actual Study Time + Productivity Insights */}
          <section
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
            aria-label="Planned vs actual hours and insights"
          >
            <PlannedVsActualChart
              subjectDistribution={analytics.subjectDistribution}
              rangeLabel={activeRangeLabel}
            />
            <ProductivityInsightsCard insights={analytics.insights} />
          </section>

          {/* Historical Progress by Week */}
          <WeeklyHistoryTable
            weeklyHistory={analytics.weeklyHistory}
            rangeLabel={activeRangeLabel}
          />
        </div>
      )}
    </WorkspaceLayout>
  );
}
