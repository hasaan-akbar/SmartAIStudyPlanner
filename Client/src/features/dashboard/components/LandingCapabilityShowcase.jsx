const WEEKLY_SCHEDULE_DAYS = [
  {
    dayLabel: 'Mon, Nov 24',
    isCurrent: false,
    blocks: [
      { code: 'CS 301', codeClass: 'text-primary', topic: 'Graph Traversal', time: '14:00 – 16:00' },
      {
        code: 'MATH 240',
        codeClass: 'text-primary-navy',
        topic: 'Vector Spaces',
        time: '17:00 – 18:30',
      },
    ],
  },
  {
    dayLabel: 'Tue, Nov 25',
    isCurrent: false,
    blocks: [
      { code: 'STAT 310', codeClass: 'text-success', topic: 'Regression Lab', time: '10:00 – 12:00' },
      { code: 'PHIL 215', codeClass: 'text-primary', topic: 'Ethics Outline', time: '15:30 – 17:00' },
    ],
  },
  {
    dayLabel: 'Wed, Nov 26',
    isCurrent: true,
    blocks: [
      {
        code: 'CS 301',
        codeClass: 'text-primary',
        topic: 'Dynamic Prog.',
        time: '14:00 – 15:30',
        activeBorder: true,
      },
      {
        code: 'PHYS 202',
        codeClass: 'text-primary-navy',
        topic: "Gauss's Law",
        time: '17:00 – 18:00',
      },
    ],
  },
];

const SAMPLE_DEADLINES = [
  {
    title: 'Problem Set 4: Graph Traversal',
    course: 'CS 301',
    dueDate: 'Nov 27',
    badgeText: 'Due tomorrow',
    badgeClass: 'bg-soft-amber text-on-soft-amber',
  },
  {
    title: 'Linear Regression Lab Report',
    course: 'STAT 310',
    dueDate: 'Nov 29',
    badgeText: 'In progress',
    badgeClass: 'bg-soft-teal text-primary-navy',
  },
  {
    title: 'Midterm Exam: Algorithms',
    course: 'CS 301',
    dueDate: 'Dec 02',
    badgeText: 'Exam · 6d',
    badgeClass: 'bg-soft-red text-on-soft-red',
  },
];

export default function LandingCapabilityShowcase() {
  return (
    <section
      id="features"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 flex flex-col gap-20"
    >
      <div className="max-w-2xl flex flex-col gap-3">
        <span className="font-label text-label-md text-primary uppercase tracking-wider">
          Platform Capabilities
        </span>
        <h2 className="font-headline text-headline-lg text-primary-navy text-balance">
          Built around how university semesters actually work
        </h2>
        <p className="font-body text-body-lg text-text-secondary text-pretty">
          No generic to-do lists. Every view connects your subjects, deadlines, and available study
          time.
        </p>
      </div>

      {/* Capability 1: Asymmetric Split — AI Weekly Study Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <h3 className="font-headline text-headline-md text-primary-navy">
            AI-assisted weekly study plans
          </h3>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            Set your target study hours and upcoming exam dates. Smart AI Study Planner allocates
            focused study blocks across your week so high-priority topics never get crowded out.
          </p>
          <ul className="flex flex-col gap-2.5 pt-2">
            <li className="flex items-start gap-2.5 text-body-md text-on-surface">
              <span
                className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                aria-hidden="true"
              >
                check
              </span>
              <span>Balances heavy technical subjects with reading-intensive courses</span>
            </li>
            <li className="flex items-start gap-2.5 text-body-md text-on-surface">
              <span
                className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                aria-hidden="true"
              >
                check
              </span>
              <span>Adjusts draft schedules for your review when new assignments or exams are added</span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-7 bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
            <span className="font-title text-title-sm text-on-surface">
              Weekly Schedule · Nov 24 – Nov 28
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md whitespace-nowrap">
              20 hrs planned
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {WEEKLY_SCHEDULE_DAYS.map((day) => (
              <div
                key={day.dayLabel}
                className="bg-background border border-border rounded p-3 flex flex-col gap-2"
              >
                <span
                  className={`font-label text-label-md ${
                    day.isCurrent ? 'text-on-surface font-semibold' : 'text-text-secondary'
                  }`}
                >
                  {day.dayLabel}
                </span>
                {day.blocks.map((block) => (
                  <div
                    key={`${day.dayLabel}-${block.code}`}
                    className={`bg-surface border rounded p-2.5 flex flex-col gap-1 ${
                      block.activeBorder ? 'border-primary' : 'border-border'
                    }`}
                  >
                    <span className={`font-label text-label-md ${block.codeClass}`}>
                      {block.code}
                    </span>
                    <span className="font-body text-body-sm text-on-surface">{block.topic}</span>
                    <span className="font-label text-label-sm text-text-muted tabular-nums">
                      {block.time}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Capability 2: Reversed Split — Assignments, Exams & Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-7 order-2 lg:order-1 bg-surface border border-border rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
            <span className="font-title text-title-sm text-on-surface">
              Assignments &amp; Examinations
            </span>
            <span className="font-label text-label-md text-text-secondary whitespace-nowrap">
              Sorted by due date
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Title</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Due Date</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {SAMPLE_DEADLINES.map((item) => (
                  <tr key={item.title}>
                    <td className="px-4 py-3 font-body text-body-md text-on-surface">
                      {item.title}
                    </td>
                    <td className="px-4 py-3 font-body text-body-sm text-text-secondary whitespace-nowrap">
                      {item.course}
                    </td>
                    <td className="px-4 py-3 font-body text-body-sm text-text-muted tabular-nums whitespace-nowrap">
                      {item.dueDate}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${item.badgeClass}`}
                      >
                        {item.badgeText}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 order-1 lg:order-2 flex flex-col gap-4">
          <h3 className="font-headline text-headline-md text-primary-navy">
            Subjects, topics, and deadlines in one place
          </h3>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            Break each course down into syllabus topics, attach assignments and exam dates, and see
            immediately what needs attention next.
          </p>
          <ul className="flex flex-col gap-2.5 pt-2">
            <li className="flex items-start gap-2.5 text-body-md text-on-surface">
              <span
                className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                aria-hidden="true"
              >
                check
              </span>
              <span>Clear status indicators for due-soon tasks and upcoming exams</span>
            </li>
            <li className="flex items-start gap-2.5 text-body-md text-on-surface">
              <span
                className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                aria-hidden="true"
              >
                check
              </span>
              <span>Track topic-by-topic mastery across every enrolled subject</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Capability 3: Wide Editorial Strip — Study Sessions & Analytics */}
      <div className="bg-surface border border-border rounded-md p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 flex flex-col gap-3">
          <h3 className="font-headline text-headline-md text-primary-navy">
            Focus session tracking &amp; productivity analytics
          </h3>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            Run a built-in focus timer or log completed study hours manually. Review how your actual
            study time compares against your weekly target across subjects.
          </p>
        </div>
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-background border border-border rounded p-4 flex flex-col gap-1">
            <span className="font-label text-label-md text-text-secondary">Focus timer</span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              25:00
            </span>
            <span className="font-body text-body-sm text-text-secondary">
              Linked to active topic
            </span>
          </div>
          <div className="bg-background border border-border rounded p-4 flex flex-col gap-1">
            <span className="font-label text-label-md text-text-secondary">Weekly consistency</span>
            <span className="font-headline text-headline-md text-success tabular-nums">
              6-day streak
            </span>
            <span className="font-body text-body-sm text-text-secondary tabular-nums">
              Avg 2h 25m / day
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
