import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  ANALYTICS_PREVIEW_SUBJECTS,
  DEADLINE_PREVIEW_ITEMS,
  FREE_VS_PREMIUM_HIGHLIGHTS,
  REMINDER_PREVIEW_CARDS,
  SUBJECT_PREVIEW_TOPICS,
  TIMETABLE_PREVIEW_DAYS,
  filterPreviewDeadlines,
} from '../validations/featuresCatalog';

/**
 * Reusable narrative column for split feature showcase sections.
 */
export function FeatureNarrativeBlock({ icon, eyebrow, title, description, bullets = [] }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="inline-flex items-center gap-2 text-primary">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
          {icon}
        </span>
        <span className="font-label text-label-md uppercase tracking-wider">{eyebrow}</span>
      </div>
      <h2 className="font-headline text-headline-lg text-primary-navy text-balance">{title}</h2>
      <p className="font-body text-body-md text-text-secondary text-pretty">{description}</p>
      {bullets.length > 0 ? (
        <ul className="flex flex-col gap-2.5 pt-2">
          {bullets.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2.5 text-body-md text-on-surface">
              <span
                className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                aria-hidden="true"
              >
                check
              </span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Section 1: Split-Screen — Academic Subject Management.
 */
export function SubjectManagementShowcase() {
  return (
    <section
      id="subject-management"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 scroll-mt-20"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-5">
          <FeatureNarrativeBlock
            icon="menu_book"
            eyebrow="Subject Management"
            title="Structure every course by syllabus topic"
            description="Organize your semester around real university courses rather than flat folders. Break each subject into individual topics, mark mastery as you study, and link deadlines directly to the course."
            bullets={[
              'Course codes, credit load, and topic-level checklists',
              'Instant visibility into which syllabus units need review',
            ]}
          />
        </div>

        {/* Realistic Subject & Topic UI Preview */}
        <div
          aria-label="Illustrative subject syllabus preview"
          className="lg:col-span-7 bg-surface border border-border rounded-md overflow-hidden"
        >
          <div className="px-5 py-3.5 bg-primary-navy text-on-primary-navy flex flex-wrap items-center justify-between gap-2">
            <span className="font-title text-title-sm">CS 301 · Algorithms &amp; Complexity</span>
            <span className="font-label text-label-md tabular-nums">10 of 14 topics mastered</span>
          </div>
          <div className="p-5 flex flex-col gap-4">
            <div
              className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden"
              role="progressbar"
              aria-label="Sample syllabus mastery progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={71}
            >
              <div className="h-full bg-primary rounded-full" style={{ width: '71%' }} />
            </div>
            <div className="divide-y divide-border border border-border rounded">
              {SUBJECT_PREVIEW_TOPICS.map((topic) => (
                <div
                  key={topic.id}
                  className={`px-4 py-3 flex items-center justify-between gap-3 ${topic.rowBgClass}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`material-symbols-outlined text-[18px] shrink-0 ${topic.iconClass}`}
                      aria-hidden="true"
                    >
                      {topic.icon}
                    </span>
                    <span className={`font-body text-body-md truncate ${topic.titleClass}`}>
                      {topic.title}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-md whitespace-nowrap ${topic.badgeClass}`}
                  >
                    {topic.statusLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Section 2: Reversed Split — Assignment Organization & Exam Tracking.
 */
export function DeadlinesTrackingShowcase() {
  const [filterMode, setFilterMode] = useState('all');
  const visibleRows = filterPreviewDeadlines(DEADLINE_PREVIEW_ITEMS, filterMode);

  return (
    <section id="deadlines" className="bg-surface border-y border-border scroll-mt-20">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Realistic Assignments & Exams UI Preview */}
          <div
            aria-label="Illustrative assignments and exams preview"
            className="lg:col-span-7 order-2 lg:order-1 bg-background border border-border rounded-md p-5 flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2" role="group" aria-label="Filter sample deadlines">
                <button
                  type="button"
                  aria-pressed={filterMode === 'all'}
                  onClick={() => setFilterMode('all')}
                  className={
                    filterMode === 'all'
                      ? 'px-3 py-1 rounded bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
                      : 'px-3 py-1 rounded bg-surface border border-border font-label text-label-md text-text-secondary hover:text-primary-navy transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
                  }
                >
                  All Deadlines
                </button>
                <button
                  type="button"
                  aria-pressed={filterMode === 'exams'}
                  onClick={() => setFilterMode('exams')}
                  className={
                    filterMode === 'exams'
                      ? 'px-3 py-1 rounded bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
                      : 'px-3 py-1 rounded bg-surface border border-border font-label text-label-md text-text-secondary hover:text-primary-navy transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
                  }
                >
                  Exams Only
                </button>
              </div>
              <span className="font-label text-label-md text-text-secondary tabular-nums">
                {visibleRows.length} {visibleRows.length === 1 ? 'sample item' : 'sample items'}
              </span>
            </div>

            <div className="bg-surface border border-border rounded overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-border">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-label text-label-md text-text-secondary">
                      Deliverable
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-label text-label-md text-text-secondary">
                      Type
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-label text-label-md text-text-secondary">
                      Due
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-label text-label-md text-text-secondary">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleRows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-body text-body-md text-on-surface">
                        {row.deliverable}
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm text-text-secondary whitespace-nowrap">
                        {row.type}
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm text-text-secondary tabular-nums whitespace-nowrap">
                        {row.due}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${row.badgeClass}`}
                        >
                          {row.statusLabel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2">
            <FeatureNarrativeBlock
              icon="assignment"
              eyebrow="Assignments & Exams"
              title="Never lose sight of an assignment or exam date"
              description="Separate everyday coursework from high-stakes examinations while keeping both in one prioritized timeline. Filter by subject, due status, or deliverable type."
              bullets={[
                'Automatic urgency badges for due-tomorrow tasks and exam countdowns',
                'Exams automatically inform your AI study plan weighting',
              ]}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Section 3: Horizontal Showcase — Personalized Weekly Timetable & AI Study Plan.
 */
export function AITimetableShowcase() {
  return (
    <section
      id="timetable"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col gap-8 scroll-mt-20"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="inline-flex items-center gap-2 text-primary">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              auto_awesome
            </span>
            <span className="font-label text-label-md uppercase tracking-wider">
              AI Study Planning &amp; Timetable
            </span>
          </div>
          <h2 className="font-headline text-headline-lg text-primary-navy text-balance">
            Personalized weekly schedules built from your real constraints
          </h2>
        </div>
        <div className="lg:col-span-5">
          <p className="font-body text-body-md text-text-secondary text-pretty">
            Set your available study hours per day and preferred session length. The AI planner
            generates a conflict-free weekly timetable that prioritizes upcoming exams and
            unfinished topics.
          </p>
        </div>
      </div>

      {/* Horizontal Timetable + AI Generator Controls Preview */}
      <div
        aria-label="Illustrative AI-generated weekly study timetable"
        className="bg-surface border border-border rounded-md overflow-hidden"
      >
        <div className="px-5 py-4 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="font-label text-label-md text-text-secondary">Weekly target:</span>
              <span className="px-2.5 py-1 rounded bg-surface border border-border font-label text-label-md text-on-surface tabular-nums">
                20 hrs / week
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-label text-label-md text-text-secondary">Priority mode:</span>
              <span className="px-2.5 py-1 rounded bg-soft-teal font-label text-label-md text-primary-navy">
                Exam Proximity
              </span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              auto_awesome
            </span>
            <span>Plan Generated</span>
          </span>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {TIMETABLE_PREVIEW_DAYS.map((day) => (
            <div
              key={day.key}
              className={`bg-background border rounded p-3.5 flex flex-col gap-2.5 ${
                day.isToday ? 'border-primary' : 'border-border'
              }`}
            >
              {day.isToday ? (
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-sm text-on-surface">{day.label}</span>
                  <span className="font-label text-label-sm text-primary">Today</span>
                </div>
              ) : (
                <span className="font-title text-title-sm text-on-surface">{day.label}</span>
              )}

              {day.blocks.map((block) => (
                <div
                  key={`${day.key}-${block.topic}`}
                  className={`bg-surface border rounded p-3 flex flex-col gap-1 ${
                    block.highlighted ? 'border-primary' : 'border-border'
                  }`}
                >
                  <span className={`font-label text-label-md ${block.courseClass}`}>
                    {block.course}
                  </span>
                  <span className="font-body text-body-sm text-on-surface">{block.topic}</span>
                  <span className="font-label text-label-sm text-text-secondary tabular-nums">
                    {block.time}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Section 4: Asymmetric 12-Col Showcase — Study Session Tracking & Academic Progress Analytics.
 */
export function SessionsAnalyticsShowcase() {
  return (
    <section id="analytics" className="bg-surface border-y border-border scroll-mt-20">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Study Session Tracking */}
        <div className="lg:col-span-5 bg-background border border-border rounded-md p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2 text-primary">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              timer
            </span>
            <span className="font-label text-label-md uppercase tracking-wider">
              Study Session Tracking
            </span>
          </div>
          <h2 className="font-headline text-headline-md text-primary-navy">
            Log every focused block
          </h2>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            Start the built-in session timer directly from a scheduled study block or record
            completed hours manually. Every session updates your subject totals automatically.
          </p>
          <div className="bg-surface border border-border rounded p-4 flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-text-secondary">Active session</span>
              <span className="font-headline text-headline-lg text-primary-navy tabular-nums">
                25:00
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-on-primary font-label text-label-md">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                play_arrow
              </span>
              <span>Start</span>
            </span>
          </div>
        </div>

        {/* Academic Progress Analytics */}
        <div className="lg:col-span-7 bg-background border border-border rounded-md p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2 text-primary">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              bar_chart
            </span>
            <span className="font-label text-label-md uppercase tracking-wider">
              Progress Analytics
            </span>
          </div>
          <h2 className="font-headline text-headline-md text-primary-navy">
            See where your study hours actually go
          </h2>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            Compare planned versus completed study hours across subjects, spot neglected courses
            early, and track your weekly study consistency.
          </p>
          <div className="bg-surface border border-border rounded p-4 flex flex-col gap-3">
            {ANALYTICS_PREVIEW_SUBJECTS.map((subject) => (
              <div key={subject.id} className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-2 font-body text-body-sm">
                  <span className="text-on-surface font-medium">{subject.name}</span>
                  <span className="text-text-secondary tabular-nums">{subject.hoursLabel}</span>
                </div>
                <div
                  className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden"
                  role="progressbar"
                  aria-label={`${subject.name} weekly completion`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={subject.percent}
                >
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
    </section>
  );
}

/**
 * Section 5: Compact Capability Group — Smart Reminders & Notifications.
 */
export function SmartRemindersShowcase() {
  return (
    <section
      id="reminders"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 scroll-mt-20"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="inline-flex items-center gap-2 text-primary">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              notifications_active
            </span>
            <span className="font-label text-label-md uppercase tracking-wider">
              Smart Reminders
            </span>
          </div>
          <h2 className="font-headline text-headline-lg text-primary-navy text-balance">
            Timely academic reminders without notification noise
          </h2>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            Receive focused alerts for assignments due tomorrow, upcoming exam windows, and daily
            study block start times.
          </p>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {REMINDER_PREVIEW_CARDS.map((card) => (
            <div
              key={card.id}
              className="bg-surface border border-border rounded-md p-4 flex items-start gap-3"
            >
              <span
                className={`inline-flex items-center justify-center w-8 h-8 rounded shrink-0 ${card.iconWrapClass}`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {card.icon}
                </span>
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-sm text-on-surface">{card.title}</span>
                <span className="font-body text-body-sm text-text-secondary">{card.detail}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Section 6: Free vs Premium Feature Highlights.
 */
export function FreeVsPremiumHighlightsSection({ isAuthenticated = false }) {
  return (
    <section id="pricing-highlights" className="bg-surface border-y border-border scroll-mt-20">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-xl flex flex-col gap-2">
            <span className="font-label text-label-md text-primary uppercase tracking-wider">
              Free vs Premium
            </span>
            <h2 className="font-headline text-headline-lg text-primary-navy">
              Clear capabilities across both plans
            </h2>
          </div>
          <Link
            to={isAuthenticated ? WORKSPACE_ROUTES.BILLING_COMPARE : PUBLIC_ROUTES.PRICING}
            className="inline-flex items-center gap-1.5 font-label text-label-lg text-primary hover:underline self-start sm:self-auto whitespace-nowrap"
          >
            <span>Compare full plan details</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>

        <div className="bg-background border border-border rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle border-b border-border">
              <tr>
                <th scope="col" className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                  Capability
                </th>
                <th scope="col" className="px-5 py-3.5 font-label text-label-md text-on-surface">
                  Free
                </th>
                <th scope="col" className="px-5 py-3.5 font-label text-label-md text-primary">
                  Premium
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {FREE_VS_PREMIUM_HIGHLIGHTS.map((row) => (
                <tr key={row.key}>
                  <td className="px-5 py-3.5 font-body text-body-md text-on-surface">
                    {row.capability}
                  </td>
                  <td className="px-5 py-3.5 font-body text-body-md text-text-secondary">
                    {row.free}
                  </td>
                  <td
                    className={`px-5 py-3.5 font-body text-body-md font-medium ${
                      row.premiumAccent ? 'text-primary' : 'text-on-surface'
                    }`}
                  >
                    {row.premium}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/**
 * Final Start Planning CTA matching Stitch Screen 51.
 */
export function FeaturesFinalCtaSection({ isAuthenticated = false }) {
  return (
    <section
      id="start-planning"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
    >
      <div className="bg-primary-navy text-on-primary-navy rounded-lg p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col gap-2 max-w-xl">
          <h2 className="font-headline text-headline-lg text-on-primary-navy text-balance">
            Start organizing your semester with clarity
          </h2>
          <p className="font-body text-body-lg text-on-primary-navy/80 text-pretty">
            Create your free student account and build your first AI-assisted weekly study plan in
            minutes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to={isAuthenticated ? WORKSPACE_ROUTES.DASHBOARD : AUTH_ROUTES.REGISTER}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-surface hover:text-primary-navy transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
          >
            {isAuthenticated ? 'Open Your Workspace' : 'Start Planning for Free'}
          </Link>
          <Link
            to={PUBLIC_ROUTES.HOW_IT_WORKS}
            className="inline-flex items-center justify-center px-4 py-2.5 rounded border border-on-primary-navy/25 text-on-primary-navy font-label text-label-lg hover:bg-on-primary-navy/10 transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
          >
            See How It Works
          </Link>
        </div>
      </div>
    </section>
  );
}
