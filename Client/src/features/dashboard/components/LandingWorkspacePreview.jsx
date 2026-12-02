const SUMMARY_METRICS = [
  {
    label: 'Weekly goal',
    value: '14.5 / 20h',
    progressPercent: 73,
  },
  {
    label: 'Due this week',
    value: '4 tasks',
    badge: { text: '1 due tomorrow', className: 'bg-soft-amber text-on-soft-amber' },
  },
  {
    label: 'Next exam',
    value: 'Dec 2',
    subtitle: 'CS 301 Midterm',
  },
];

const TODAY_SESSIONS = [
  {
    time: '09:00 – 10:30',
    title: 'MATH 240 · Eigenvalues',
    status: 'Done',
    badgeClass: 'bg-soft-green text-on-soft-green',
    highlighted: false,
  },
  {
    time: '14:00 – 15:30',
    title: 'CS 301 · Dynamic Prog.',
    status: 'Up next',
    badgeClass: 'bg-soft-teal text-primary-navy',
    highlighted: true,
  },
  {
    time: '17:00 – 18:00',
    title: "PHYS 202 · Gauss's Law",
    status: 'Planned',
    badgeClass: 'bg-surface-subtle text-text-secondary',
    highlighted: false,
  },
];

const SUBJECT_PROGRESS = [
  { code: 'CS 301', percent: 71, barClass: 'bg-primary' },
  { code: 'MATH 240', percent: 67, barClass: 'bg-primary' },
  { code: 'STAT 310', percent: 90, barClass: 'bg-success' },
];

export default function LandingWorkspacePreview() {
  return (
    <div
      aria-label="Illustrative student workspace preview"
      className="bg-surface border border-border rounded-lg overflow-hidden shadow-sm"
    >
      {/* Workspace Chrome Bar */}
      <div className="bg-primary-navy text-on-primary-navy px-4 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="material-symbols-outlined text-[16px] text-soft-teal shrink-0"
            aria-hidden="true"
          >
            school
          </span>
          <span className="font-label text-label-md text-on-primary-navy truncate">
            Student Workspace · Week 11
          </span>
        </div>
        <span className="font-label text-label-sm text-on-primary-navy/80 tabular-nums whitespace-nowrap">
          Nov 23 – Nov 29
        </span>
      </div>

      {/* Preview Body */}
      <div className="bg-background p-4 sm:p-5 flex flex-col gap-4">
        {/* Top Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SUMMARY_METRICS.map((metric) => (
            <div
              key={metric.label}
              className="bg-surface border border-border rounded p-3 flex flex-col gap-1"
            >
              <span className="font-label text-label-sm text-text-muted">{metric.label}</span>
              <span className="font-headline text-title-md text-on-surface tabular-nums">
                {metric.value}
              </span>
              {typeof metric.progressPercent === 'number' && (
                <div className="w-full h-1 rounded-full bg-surface-subtle overflow-hidden mt-0.5">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${metric.progressPercent}%` }}
                  />
                </div>
              )}
              {metric.badge && (
                <span
                  className={`inline-flex items-center self-start px-2 py-0.5 rounded-full font-label text-label-sm ${metric.badge.className}`}
                >
                  {metric.badge.text}
                </span>
              )}
              {metric.subtitle && (
                <span className="font-body text-body-sm text-text-secondary">
                  {metric.subtitle}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Timetable & Subject Progress Split */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Today's AI Study Plan */}
          <div className="sm:col-span-7 bg-surface border border-border rounded p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
              <span className="font-title text-title-sm text-on-surface">
                Today&apos;s AI Study Plan
              </span>
              <span className="font-label text-label-sm text-primary">Balanced</span>
            </div>
            <div className="flex flex-col gap-2">
              {TODAY_SESSIONS.map((session) => (
                <div
                  key={session.time}
                  className={`flex items-center justify-between gap-2 text-body-sm ${
                    session.highlighted ? 'bg-background px-2 py-1.5 rounded' : ''
                  }`}
                >
                  <span
                    className={`tabular-nums whitespace-nowrap ${
                      session.highlighted ? 'text-on-surface font-medium' : 'text-text-muted'
                    }`}
                  >
                    {session.time}
                  </span>
                  <span
                    className={`truncate flex-1 ${
                      session.status === 'Planned'
                        ? 'text-text-secondary'
                        : 'text-on-surface font-medium'
                    }`}
                  >
                    {session.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${session.badgeClass}`}
                  >
                    {session.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Subject Progress */}
          <div className="sm:col-span-5 bg-surface border border-border rounded p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
              <span className="font-title text-title-sm text-on-surface">Subject Progress</span>
              <span className="font-label text-label-sm text-text-muted">Topics</span>
            </div>
            <div className="flex flex-col gap-2.5">
              {SUBJECT_PROGRESS.map((subject) => (
                <div key={subject.code} className="flex flex-col gap-1">
                  <div className="flex justify-between text-label-md">
                    <span className="text-on-surface">{subject.code}</span>
                    <span className="text-text-muted tabular-nums">{subject.percent}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className={`h-full rounded-full ${subject.barClass}`}
                      style={{ width: `${subject.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
