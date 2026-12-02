import { Link } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import PublicLayout from '../../../components/layout/PublicLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  AI_DRAFT_PREVIEW_BLOCKS,
  AVAILABILITY_PREVIEW_DAYS,
  ENROLLED_SUBJECTS_PREVIEW,
  PROFILE_SETUP_PREVIEW_FIELDS,
  SCHEDULING_PRIORITY_FACTORS,
  WORKFLOW_STEPS_CATALOG,
} from '../validations/howItWorksCatalog';

function WorkflowStepRow({ step, preview }) {
  return (
    <div id={step.id} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
      <div className="lg:col-span-5 flex items-start gap-4">
        <div
          aria-hidden="true"
          className={`w-9 h-9 rounded-full flex items-center justify-center font-headline text-title-sm shrink-0 mt-0.5 tabular-nums ${
            step.accentTeal
              ? 'bg-primary text-on-primary'
              : 'bg-primary-navy text-on-primary-navy'
          }`}
        >
          {step.stepNumber}
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-headline-md text-primary-navy">
            <span className="sr-only">Step {step.stepNumber}: </span>
            {step.title}
          </h2>
          <p className="font-body text-body-md text-text-secondary text-pretty">
            {step.description}
          </p>
        </div>
      </div>

      <div className="lg:col-span-7">{preview}</div>
    </div>
  );
}

/**
 * Screen 52 — How It Works Page (`/how-it-works`).
 * Presents the actual five-step student workflow (onboarding, academic setup, availability,
 * editable AI study plan review, and session/progress tracking) plus scheduling priority logic.
 */
export default function HowItWorksPage() {
  const { isAuthenticated } = useAuth();

  const stepPreviews = {
    'step-profile': (
      <div
        aria-label="Illustrative academic profile setup preview"
        className="bg-surface border border-border rounded-md p-5"
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-border">
          <span className="font-title text-title-sm text-on-surface">Academic Profile Setup</span>
          <span className="font-label text-label-md text-text-secondary tabular-nums">
            Step 1 of 5
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {PROFILE_SETUP_PREVIEW_FIELDS.map((field) => (
            <div key={field.label} className="flex flex-col gap-1">
              <span className="font-label text-label-md text-text-secondary">{field.label}</span>
              <div
                className={`px-3 py-2 rounded border border-border bg-background font-body text-body-md text-on-surface ${
                  field.tabular ? 'tabular-nums' : ''
                }`}
              >
                {field.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),

    'step-subjects': (
      <div
        aria-label="Illustrative enrolled subjects and deadlines preview"
        className="bg-surface border border-border rounded-md overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
          <span className="font-title text-title-sm text-on-surface">
            Enrolled Subjects &amp; Deadlines
          </span>
          <span className="font-label text-label-md text-primary">+ Add subject</span>
        </div>
        <div className="divide-y divide-border">
          {ENROLLED_SUBJECTS_PREVIEW.map((item) => (
            <div
              key={item.id}
              className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex flex-col">
                <span className="font-title text-title-sm text-on-surface">{item.title}</span>
                <span className="font-body text-body-sm text-text-secondary">{item.subtitle}</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-md whitespace-nowrap ${item.badgeClass}`}
              >
                {item.badgeLabel}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),

    'step-availability': (
      <div
        aria-label="Illustrative weekly study availability preview"
        className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <span className="font-title text-title-sm text-on-surface">Weekly Study Availability</span>
          <span className="font-label text-label-md text-primary tabular-nums">
            20 hrs / week target
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {AVAILABILITY_PREVIEW_DAYS.map((slot) => (
            <div
              key={slot.day}
              className="bg-background border border-border rounded p-3 flex flex-col gap-1"
            >
              <span className="font-label text-label-md text-on-surface">{slot.day}</span>
              <span className="font-body text-body-sm text-text-secondary tabular-nums">
                {slot.window}
              </span>
              <span className="font-label text-label-sm text-primary tabular-nums">
                {slot.openLabel}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),

    'step-ai-plan': (
      <div
        aria-label="Illustrative AI draft suggestion review preview"
        className="bg-surface border border-primary rounded-md overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-soft-teal border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              auto_awesome
            </span>
            <span className="font-title text-title-sm text-primary-navy">
              AI Draft Suggestion · Review Before Saving
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface text-primary-navy font-label text-label-md">
            Editable
          </span>
        </div>
        <div className="divide-y divide-border">
          {AI_DRAFT_PREVIEW_BLOCKS.map((block) => (
            <div
              key={block.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex flex-col">
                <span className="font-title text-title-sm text-on-surface">{block.title}</span>
                <span className="font-body text-body-sm text-text-secondary tabular-nums">
                  {block.meta}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0" aria-hidden="true">
                <span className="px-2.5 py-1 rounded border border-border bg-surface font-label text-label-md text-on-surface">
                  Edit
                </span>
                <span className="px-2.5 py-1 rounded bg-primary text-on-primary font-label text-label-md">
                  Accept
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),

    'step-progress': (
      <div
        aria-label="Illustrative weekly study progress preview"
        className="bg-surface border border-border rounded-md p-5 grid grid-cols-1 sm:grid-cols-2 gap-4"
      >
        <div className="bg-background border border-border rounded p-4 flex flex-col gap-2">
          <span className="font-label text-label-md text-text-secondary">Weekly Study Goal</span>
          <span className="font-headline text-headline-md text-primary-navy tabular-nums">
            14.5 / 20 hrs
          </span>
          <div
            className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden"
            role="progressbar"
            aria-label="Sample weekly study goal completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={73}
          >
            <div className="h-full bg-primary rounded-full" style={{ width: '73%' }} />
          </div>
          <span className="font-body text-body-sm text-text-secondary tabular-nums">
            73% completed
          </span>
        </div>
        <div className="bg-background border border-border rounded p-4 flex flex-col gap-2">
          <span className="font-label text-label-md text-text-secondary">Focus Consistency</span>
          <span className="font-headline text-headline-md text-success tabular-nums">
            6-day streak
          </span>
          <span className="font-body text-body-sm text-text-secondary tabular-nums">
            Avg 2h 25m logged per day
          </span>
        </div>
      </div>
    ),
  };

  return (
    <PublicLayout>
      {/* Editorial Hero */}
      <section className="bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-3xl flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Student Workflow
              </span>
              {isAuthenticated ? (
                <Link
                  to={WORKSPACE_ROUTES.DASHBOARD}
                  className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Return to Workspace</span>
                </Link>
              ) : null}
            </div>
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-primary-navy text-balance">
              How Smart AI Study Planner Works
            </h1>
            <p className="font-body text-body-lg text-text-secondary text-pretty max-w-prose">
              A structured five-step workflow that turns your semester syllabus and weekly
              availability into an actionable study schedule—while keeping you in complete control
              of every saved block.
            </p>
          </div>
        </div>
      </section>

      {/* Five-Step Numbered Editorial Timeline */}
      <section
        id="journey"
        aria-label="Five-step student workflow"
        className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20"
      >
        <div className="flex flex-col gap-16">
          {WORKFLOW_STEPS_CATALOG.map((step) => (
            <WorkflowStepRow key={step.id} step={step} preview={stepPreviews[step.id]} />
          ))}
        </div>
      </section>

      {/* Explanatory Section: How Scheduling Priorities Are Determined */}
      <section id="priorities" className="bg-surface border-y border-border scroll-mt-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col gap-8">
          <div className="max-w-2xl flex flex-col gap-2">
            <span className="font-label text-label-md text-primary uppercase tracking-wider">
              Scheduling Logic
            </span>
            <h2 className="font-headline text-headline-lg text-primary-navy">
              How scheduling priorities are determined
            </h2>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              When generating a suggested weekly study plan, Smart AI Study Planner evaluates four
              transparent factors—and always respects your manual edits.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SCHEDULING_PRIORITY_FACTORS.map((factor) => (
              <article
                key={factor.key}
                className="bg-background border border-border rounded-md p-5 flex flex-col gap-2"
              >
                <span
                  className="material-symbols-outlined text-[20px] text-primary"
                  aria-hidden="true"
                >
                  {factor.icon}
                </span>
                <h3 className="font-headline text-title-md text-primary-navy">{factor.title}</h3>
                <p className="font-body text-body-sm text-text-secondary text-pretty">
                  {factor.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Final Registration CTA */}
      <section
        id="register"
        className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
      >
        <div className="bg-primary-navy text-on-primary-navy rounded-lg p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-xl">
            <h2 className="font-headline text-headline-lg text-on-primary-navy text-balance">
              Create your free student account today
            </h2>
            <p className="font-body text-body-lg text-on-primary-navy/80 text-pretty">
              Set up your subjects, configure your weekly availability, and generate your first
              personalized study plan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to={isAuthenticated ? WORKSPACE_ROUTES.DASHBOARD : AUTH_ROUTES.REGISTER}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-surface hover:text-primary-navy transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
            >
              {isAuthenticated ? 'Open Your Workspace' : 'Create Free Account'}
            </Link>
            <Link
              to={PUBLIC_ROUTES.FEATURES}
              className="inline-flex items-center justify-center px-4 py-2.5 rounded border border-on-primary-navy/25 text-on-primary-navy font-label text-label-lg hover:bg-on-primary-navy/10 transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
            >
              Explore Features
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
