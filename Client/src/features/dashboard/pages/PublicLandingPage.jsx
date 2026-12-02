import { Link } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES } from '../../../app/constants/routes';
import PublicLayout from '../../../components/layout/PublicLayout';
import LandingCapabilityShowcase from '../components/LandingCapabilityShowcase';
import LandingWorkspacePreview from '../components/LandingWorkspacePreview';

const VALUE_PILLARS = [
  {
    icon: 'folder_managed',
    title: 'Organized learning',
    description:
      'Keep every course, syllabus topic, assignment, and exam date structured in one calm academic workspace.',
    paddingClass: 'md:pr-6',
  },
  {
    icon: 'auto_awesome',
    title: 'Smarter scheduling',
    description:
      'Generate realistic weekly study plans weighted by exam proximity, topic difficulty, and your available hours.',
    paddingClass: 'pt-6 md:pt-0 md:px-6',
  },
  {
    icon: 'insights',
    title: 'Measurable progress',
    description:
      'Log focus sessions, monitor topic completion across subjects, and review weekly productivity trends.',
    paddingClass: 'pt-6 md:pt-0 md:pl-6',
  },
];

const WORKFLOW_STEPS = [
  {
    step: 'Step 1',
    title: 'Add courses and deadlines',
    description:
      'Enter your semester courses, syllabus topics, upcoming assignments, and exam dates in a few minutes.',
  },
  {
    step: 'Step 2',
    title: 'Build your weekly plan',
    description:
      'Choose your weekly study hour target and let the AI planner arrange balanced study blocks around your priorities.',
  },
  {
    step: 'Step 3',
    title: 'Track sessions and adjust',
    description:
      'Log study sessions as you work, mark topics complete, and review weekly analytics to stay ahead of exams.',
  },
];

const PLAN_TIERS = [
  {
    name: 'Free',
    badge: 'Core Plan',
    badgeClass: 'bg-surface-subtle text-text-secondary',
    cardClass: 'border border-border',
    description:
      'Essential tools to organize subjects, track deadlines, and build weekly study habits.',
    features: [
      'Subject and topic organization',
      'Assignment and examination tracking',
      'Monthly AI-assisted study plan generation',
      'Study session timer and progress overview',
    ],
    ctaLabel: 'Start Planning for Free',
    ctaTo: AUTH_ROUTES.REGISTER,
    ctaClass:
      'border border-border bg-surface text-on-surface hover:bg-surface-subtle',
  },
  {
    name: 'Premium',
    badge: 'Full Access',
    badgeClass: 'bg-soft-teal text-primary-navy',
    cardClass: 'border-2 border-primary',
    description:
      'Designed for demanding semesters with expanded AI schedule updates and deeper productivity analytics.',
    features: [
      'Everything in Free',
      'Expanded AI study plan generations and rebalancing',
      'Detailed subject-by-subject productivity analytics',
      'Flexible subscription management in your workspace',
    ],
    ctaLabel: 'View Premium in Workspace',
    ctaTo: PUBLIC_ROUTES.PRICING,
    ctaClass: 'bg-primary text-on-primary hover:bg-primary-navy',
  },
];

const ILLUSTRATIVE_EXAMPLES = [
  {
    quote:
      '"Having my algorithms midterm, lab reports, and weekly study blocks in one place stopped me from cramming the night before."',
    initials: 'ES',
    avatarClass: 'bg-primary-navy text-on-primary-navy',
    name: 'Elena Sato',
    program: 'B.S. Computer Science (Sample)',
  },
  {
    quote:
      '"The weekly planner splits my organic chemistry chapters into realistic 90-minute sessions instead of overwhelming to-do lists."',
    initials: 'MR',
    avatarClass: 'bg-primary text-on-primary',
    name: 'Marcus Reid',
    program: 'B.S. Biochemistry (Sample)',
  },
  {
    quote:
      '"Logging my study sessions showed me I was spending twice as much time on one seminar and neglecting statistics."',
    initials: 'NP',
    avatarClass: 'bg-primary-navy text-on-primary-navy',
    name: 'Nadia Patel',
    program: 'B.A. Economics (Sample)',
  },
];

export default function PublicLandingPage() {
  return (
    <PublicLayout>
      {/* Editorial Hero Section */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Copy (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="flex flex-col gap-4">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Academic Planning Platform
              </span>
              <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-primary-navy text-balance">
                Make Every Study Hour Count.
              </h1>
              <p className="font-body text-body-lg text-text-secondary text-pretty max-w-prose">
                Organize university subjects, track assignment and exam deadlines, and generate
                balanced weekly study schedules tailored to your academic workload.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={AUTH_ROUTES.REGISTER}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change whitespace-nowrap"
              >
                <span className="font-label text-label-lg">Start Planning for Free</span>
              </Link>

              <Link
                to={PUBLIC_ROUTES.FEATURES}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change whitespace-nowrap"
              >
                <span className="font-label text-label-lg">Explore Features</span>
              </Link>
            </div>

            <p className="font-body text-body-sm text-text-secondary">
              Built for university students · Free tier available with no credit card required
            </p>
          </div>

          {/* Right Realistic Product Dashboard Preview (7 cols) */}
          <div className="lg:col-span-7">
            <LandingWorkspacePreview />
          </div>
        </div>
      </section>

      {/* Core Value Pillars Strip */}
      <section className="bg-surface border-y border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 divide-y md:divide-y-0 md:divide-x divide-border">
            {VALUE_PILLARS.map((pillar) => (
              <div key={pillar.title} className={`flex flex-col gap-2 ${pillar.paddingClass}`}>
                <div className="flex items-center gap-2 text-primary">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {pillar.icon}
                  </span>
                  <h2 className="font-headline text-title-md text-on-surface">{pillar.title}</h2>
                </div>
                <p className="font-body text-body-md text-text-secondary text-pretty">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Product Capabilities */}
      <LandingCapabilityShowcase />

      {/* How It Works (3 Clear Steps) */}
      <section id="how-it-works" className="bg-surface border-y border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col gap-10">
          <div className="max-w-xl flex flex-col gap-2">
            <span className="font-label text-label-md text-primary uppercase tracking-wider">
              How It Works
            </span>
            <h2 className="font-headline text-headline-lg text-primary-navy">
              From syllabus to structured week in three steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-background border border-border rounded-md p-6 flex flex-col gap-3"
              >
                <span className="font-label text-label-md text-primary">{item.step}</span>
                <h3 className="font-headline text-headline-sm text-primary-navy">{item.title}</h3>
                <p className="font-body text-body-md text-text-secondary text-pretty">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview (Free & Premium without invented pricing) */}
      <section
        id="pricing"
        className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 flex flex-col gap-10"
      >
        <div className="max-w-xl flex flex-col gap-2">
          <span className="font-label text-label-md text-primary uppercase tracking-wider">
            Plans
          </span>
          <h2 className="font-headline text-headline-lg text-primary-navy">
            Start free, upgrade when you need more
          </h2>
          <p className="font-body text-body-md text-text-secondary">
            Every student starts with core academic organization. Upgrade to Premium for expanded AI
            planning and deeper analytics.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {PLAN_TIERS.map((plan) => (
            <article
              key={plan.name}
              className={`bg-surface ${plan.cardClass} rounded-md p-6 sm:p-8 flex flex-col justify-between gap-6 h-full`}
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-headline text-headline-md text-primary-navy">{plan.name}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${plan.badgeClass}`}
                  >
                    {plan.badge}
                  </span>
                </div>
                <p className="font-body text-body-md text-text-secondary">{plan.description}</p>
                <ul className="flex flex-col gap-2.5 pt-2 border-t border-border">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-center gap-2.5 text-body-md text-on-surface"
                    >
                      <span
                        className="material-symbols-outlined text-[18px] text-primary shrink-0"
                        aria-hidden="true"
                      >
                        check
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={plan.ctaTo}
                className={`w-full inline-flex items-center justify-center px-4 py-2.5 rounded font-label text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ${plan.ctaClass}`}
              >
                {plan.ctaLabel}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Illustrative Student Scenarios */}
      <section id="student-stories" className="bg-surface border-y border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col gap-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Student Stories
              </span>
              <h2 className="font-headline text-headline-lg text-primary-navy">
                Designed for focused university study
              </h2>
            </div>
            <span className="font-body text-body-sm text-text-secondary">
              Illustrative student examples
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {ILLUSTRATIVE_EXAMPLES.map((example) => (
              <blockquote
                key={example.name}
                className="bg-background border border-border rounded-md p-6 flex flex-col justify-between gap-4"
              >
                <p className="font-body text-body-md text-on-surface text-pretty">
                  {example.quote}
                </p>
                <footer className="flex items-center gap-3 pt-2 border-t border-border">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-label text-label-md shrink-0 ${example.avatarClass}`}
                    aria-hidden="true"
                  >
                    {example.initials}
                  </div>
                  <div className="flex flex-col">
                    <cite className="not-italic font-title text-title-sm text-on-surface">
                      {example.name}
                    </cite>
                    <span className="font-body text-body-sm text-text-secondary">
                      {example.program}
                    </span>
                  </div>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section
        id="get-started"
        className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24"
      >
        <div className="bg-primary-navy text-on-primary-navy rounded-lg p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-xl">
            <h2 className="font-headline text-headline-lg text-on-primary-navy text-balance">
              Ready to bring structure to your semester?
            </h2>
            <p className="font-body text-body-lg text-on-primary-navy/80 text-pretty">
              Create your free student workspace, organize your subjects, and build your first
              weekly study plan today.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to={AUTH_ROUTES.REGISTER}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-surface hover:text-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface transition-colors duration-state-change whitespace-nowrap"
            >
              Start Planning for Free
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
