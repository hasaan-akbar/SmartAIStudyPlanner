import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import PublicLayout from '../../../components/layout/PublicLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  AITimetableShowcase,
  DeadlinesTrackingShowcase,
  FeaturesFinalCtaSection,
  FreeVsPremiumHighlightsSection,
  SessionsAnalyticsShowcase,
  SmartRemindersShowcase,
  SubjectManagementShowcase,
} from '../components/FeatureShowcaseSections';
import { FEATURE_JUMP_LINKS } from '../validations/featuresCatalog';

/**
 * Screen 51 — Features Page (`/features`).
 * Public product capabilities showcase reproducing the complete Stitch design with
 * reusable feature sections and factual representations of implemented capabilities.
 */
export default function FeaturesPage() {
  const { isAuthenticated } = useAuth();

  return (
    <PublicLayout>
      {/* Editorial Features Hero */}
      <section id="features-overview" className="bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-3xl flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Product Capabilities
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
              Everything You Need to Stay Academically Ahead.
            </h1>
            <p className="font-body text-body-lg text-text-secondary text-pretty max-w-prose">
              Explore how Smart AI Study Planner connects your university courses, assignment
              deadlines, exam schedules, AI-assisted study plans, and focus analytics into one
              structured workspace.
            </p>

            <nav aria-label="Feature sections" className="flex flex-wrap items-center gap-2 pt-2">
              {FEATURE_JUMP_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  className="px-3 py-1.5 rounded border border-border bg-background font-label text-label-md text-on-surface hover:border-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
        </div>
      </section>

      {/* Section 1: Subject Management */}
      <SubjectManagementShowcase />

      {/* Section 2: Assignments & Exams */}
      <DeadlinesTrackingShowcase />

      {/* Section 3: AI Study Planning & Weekly Timetable */}
      <AITimetableShowcase />

      {/* Section 4: Study Session Tracking & Academic Progress Analytics */}
      <SessionsAnalyticsShowcase />

      {/* Section 5: Smart Reminders & Notifications */}
      <SmartRemindersShowcase />

      {/* Section 6: Free vs Premium Highlights */}
      <FreeVsPremiumHighlightsSection isAuthenticated={isAuthenticated} />

      {/* Final Start Planning CTA */}
      <FeaturesFinalCtaSection isAuthenticated={isAuthenticated} />
    </PublicLayout>
  );
}
