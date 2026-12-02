import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';

function formatHours(value) {
  return `${(Number(value) || 0).toFixed(1)} hrs`;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !Array.isArray(payload) || payload.length === 0) return null;

  return (
    <div className="rounded border border-border bg-surface px-3 py-2 shadow-sm text-left">
      <p className="font-label text-label-md text-primary-navy mb-1">{label}</p>
      <div className="flex flex-col gap-0.5">
        {payload.map((entry) => (
          <div
            key={entry.dataKey || entry.name}
            className="flex items-center justify-between gap-4 font-body text-body-sm"
          >
            <span className="inline-flex items-center gap-1.5 text-text-secondary">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-medium text-primary-navy tabular-nums">
              {formatHours(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Compact 3-Card Statistical Summaries matching Stitch Progress Analytics.
 */
export function AnalyticsSummaryCards({ summary, rangeLabel }) {
  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Key study metrics">
      <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-md text-text-secondary">Total study time</span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            schedule
          </span>
        </div>
        <div
          id="stat-total-hours"
          className="font-display text-headline-lg text-primary-navy tabular-nums"
        >
          {formatHours(summary.totalHours)}
        </div>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {rangeLabel} · Avg {(Number(summary.avgWeeklyHours) || 0).toFixed(1)} hrs/wk
        </span>
      </div>

      <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-md text-text-secondary">
            Completed study sessions
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            timer
          </span>
        </div>
        <div
          id="stat-sessions"
          className="font-display text-headline-lg text-primary-navy tabular-nums"
        >
          {summary.completedSessions} {summary.completedSessions === 1 ? 'session' : 'sessions'}
        </div>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {summary.skippedSessions} skipped · {summary.sessionCompletionRate}% session completion
        </span>
      </div>

      <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-md text-text-secondary">
            Task completion summary
          </span>
          <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
            task_alt
          </span>
        </div>
        <div
          id="stat-tasks"
          className="font-display text-headline-lg text-primary-navy tabular-nums"
        >
          {summary.completedTasks} of {summary.totalTasks}{' '}
          {summary.totalTasks === 1 ? 'task' : 'tasks'}
        </div>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {summary.inProgressTasks} in progress · {summary.overdueTasks} overdue
        </span>
      </div>
    </section>
  );
}

/**
 * Weekly Study Hours Trend Line Chart (Recharts).
 */
export function WeeklyHoursTrendChart({ weeklyTrend = [], rangeLabel }) {
  const hasPoints = weeklyTrend.length > 0;

  return (
    <div className="lg:col-span-7 bg-surface border border-border rounded-md p-6 flex flex-col justify-between gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-headline text-title-md text-primary-navy">
            Weekly study hours trend
          </h2>
          <p className="font-body text-body-sm text-text-secondary tabular-nums">
            {rangeLabel} · Unit: Hours logged
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 font-label text-label-md text-primary-navy shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-primary" aria-hidden="true" />
          <span>Actual hours</span>
        </span>
      </div>

      {hasPoints ? (
        <div
          className="w-full h-[225px]"
          role="img"
          aria-label={`Line chart of weekly study hours logged across ${rangeLabel}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weeklyTrend} margin={{ top: 14, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#334155', fontSize: 11, fontFamily: 'Inter, sans-serif' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
                dy={6}
              />
              <YAxis
                tickFormatter={(val) => `${val}h`}
                tick={{ fill: '#334155', fontSize: 11, fontFamily: 'Inter, sans-serif' }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={44}
              />
              <Tooltip content={<ChartTooltip />} />
              <Line
                type="monotone"
                dataKey="actualHours"
                name="Actual hours"
                stroke="#0F766E"
                strokeWidth={2.5}
                dot={{ r: 4.5, fill: '#FFFFFF', stroke: '#0F766E', strokeWidth: 2.5 }}
                activeDot={{ r: 5.5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[225px] flex items-center justify-center rounded bg-background border border-border px-4 text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No weekly study hour trend entries were recorded in this range.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Subject-wise Study Distribution horizontal bar breakdown.
 */
export function SubjectDistributionCard({
  subjectDistribution = [],
  totalHours,
  completedSessions,
  rangeLabel,
}) {
  const maxHours = subjectDistribution.reduce(
    (max, item) => Math.max(max, Number(item.actualHours) || 0),
    0
  );

  return (
    <div className="lg:col-span-5 bg-surface border border-border rounded-md p-6 flex flex-col justify-between gap-4">
      <div>
        <h2 className="font-headline text-title-md text-primary-navy">
          Subject-wise study distribution
        </h2>
        <p className="font-body text-body-sm text-text-secondary tabular-nums">
          {rangeLabel} · Total: {formatHours(totalHours)}
        </p>
      </div>

      {subjectDistribution.length > 0 ? (
        <div className="flex flex-col gap-4" role="list" aria-label="Hours logged by subject">
          {subjectDistribution.map((item) => {
            const relativeWidth =
              maxHours > 0
                ? Math.max(4, Math.min(100, Math.round((item.actualHours / maxHours) * 100)))
                : 0;
            const labelNode = item.subjectId ? (
              <Link
                to={`${WORKSPACE_ROUTES.SUBJECTS}/${item.subjectId}`}
                className="font-label text-label-md text-primary-navy hover:text-primary hover:underline truncate"
              >
                {item.label}
              </Link>
            ) : (
              <span className="font-label text-label-md text-primary-navy truncate">
                {item.label}
              </span>
            );

            return (
              <div key={item.subjectId || item.label} className="flex flex-col gap-1.5" role="listitem">
                <div className="flex items-center justify-between gap-2">
                  {labelNode}
                  <span className="font-label text-label-md text-primary-navy tabular-nums shrink-0">
                    {formatHours(item.actualHours)} ({item.sharePercent}%)
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full ${item.barColorClass || 'bg-primary'}`}
                    style={{ width: `${relativeWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-8 rounded bg-background border border-border px-4 text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No subject-attributed study hours were recorded in this range.
          </p>
        </div>
      )}

      <span className="font-body text-body-sm text-text-secondary">
        Calculated from {completedSessions} completed focus timer{' '}
        {completedSessions === 1 ? 'session' : 'sessions'}.
      </span>
    </div>
  );
}

/**
 * Planned vs. Actual Study Time Grouped Bar Chart (Recharts).
 */
export function PlannedVsActualChart({ subjectDistribution = [], rangeLabel }) {
  const hasSeries = subjectDistribution.length > 0;

  return (
    <div className="lg:col-span-7 bg-surface border border-border rounded-md p-6 flex flex-col justify-between gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-headline text-title-md text-primary-navy">
            Planned vs. actual study time
          </h2>
          <p className="font-body text-body-sm text-text-secondary tabular-nums">
            {rangeLabel} · Unit: Hours
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-label text-label-md text-text-secondary">
            <span className="w-2.5 h-2.5 rounded-sm bg-border" aria-hidden="true" />
            <span>Planned</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-label text-label-md text-primary-navy">
            <span className="w-2.5 h-2.5 rounded-sm bg-primary" aria-hidden="true" />
            <span>Actual</span>
          </span>
        </div>
      </div>

      {hasSeries ? (
        <div
          className="w-full h-[220px]"
          role="img"
          aria-label={`Grouped bar chart comparing planned and actual study hours per subject for ${rangeLabel}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={subjectDistribution}
              margin={{ top: 12, right: 16, left: -12, bottom: 4 }}
              barGap={6}
            >
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="0" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: '#14243A', fontSize: 11, fontWeight: 600, fontFamily: 'Inter, sans-serif' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
                dy={6}
              />
              <YAxis
                tickFormatter={(val) => `${val}h`}
                tick={{ fill: '#334155', fontSize: 11, fontFamily: 'Inter, sans-serif' }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={44}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(15, 118, 110, 0.05)' }} />
              <Bar
                dataKey="plannedHours"
                name="Planned"
                fill="#CBD5E1"
                radius={[3, 3, 0, 0]}
                maxBarSize={26}
              />
              <Bar
                dataKey="actualHours"
                name="Actual"
                fill="#0F766E"
                radius={[3, 3, 0, 0]}
                maxBarSize={26}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[220px] flex items-center justify-center rounded bg-background border border-border px-4 text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No planned versus actual subject comparisons are available for this date range.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Productivity Insights panel grounded strictly in persisted study logs.
 */
export function ProductivityInsightsCard({ insights = [] }) {
  return (
    <div className="lg:col-span-5 bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
          insights
        </span>
        <h2 className="font-headline text-title-md text-primary-navy">Productivity insights</h2>
      </div>

      {insights.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {insights.map((item) => (
            <li
              key={item.id || item.title}
              className="p-3.5 rounded bg-background border border-border flex flex-col gap-1"
            >
              <span className="font-label text-label-md text-primary-navy">{item.title}</span>
              <span className="font-body text-body-sm text-text-secondary text-pretty">
                {item.detail}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-4 rounded bg-background border border-border flex flex-col gap-1.5">
          <span className="font-label text-label-md text-primary-navy">
            No distinct session patterns yet
          </span>
          <span className="font-body text-body-sm text-text-secondary text-pretty">
            Continue logging completed and skipped focus sessions across different times of day to
            surface grounded productivity patterns.
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Historical Progress by Week table matching Stitch structure.
 */
export function WeeklyHistoryTable({ weeklyHistory = [], rangeLabel }) {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden"
      aria-labelledby="history-heading"
    >
      <div className="px-6 py-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2 id="history-heading" className="font-headline text-title-md text-primary-navy">
          Historical progress by week
        </h2>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">{rangeLabel}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-subtle/60">
              <th className="px-6 py-3 font-label text-label-md text-text-secondary">Week</th>
              <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                Planned Hours
              </th>
              <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                Actual Hours
              </th>
              <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                Sessions Completed
              </th>
              <th className="px-6 py-3 font-label text-label-md text-text-secondary">
                Tasks Finished
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-body text-body-sm text-primary-navy">
            {weeklyHistory.length > 0 ? (
              weeklyHistory.map((row) => (
                <tr key={row.key || row.label}>
                  <td className="px-6 py-3.5 font-medium tabular-nums">{row.label}</td>
                  <td className="px-6 py-3.5 tabular-nums">{formatHours(row.plannedHours)}</td>
                  <td className="px-6 py-3.5 tabular-nums font-medium">
                    {formatHours(row.actualHours)}
                  </td>
                  <td className="px-6 py-3.5 tabular-nums">
                    {row.completedSessions} of {row.totalSessions}
                  </td>
                  <td className="px-6 py-3.5 tabular-nums">
                    {row.completedTasks} {row.completedTasks === 1 ? 'task' : 'tasks'}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-6 py-6 text-center text-text-secondary">
                  No weekly breakdown rows were recorded for this date range.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
