import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import OnboardingLayout from '../../../components/layout/OnboardingLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import {
  extractFirstName,
  ONBOARDING_OVERVIEW_STEPS,
  resolveOnboardingRedirect,
} from '../services/onboardingService';

export default function OnboardingWelcomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const {
    backendStatus,
    completedSteps,
    completedCount,
    totalSteps,
    progressPercent,
    nextStepRoute,
    isCheckingStatus,
    startOnboarding,
    skipOnboarding,
  } = useOnboardingProgress();

  const [isNavigating, setIsNavigating] = useState(false);

  const allowRevisit =
    Boolean(location.state?.allowRevisit) || searchParams.get('revisit') === 'true';

  const redirectPath = resolveOnboardingRedirect(user, backendStatus, allowRevisit);
  if (redirectPath) {
    return <Navigate to={redirectPath} replace />;
  }

  const firstName = extractFirstName(user?.name);
  const welcomeBadgeLabel = firstName ? `Welcome, ${firstName}` : 'Welcome';
  const progressLabel = `Welcome · ${completedCount} of ${totalSteps} steps`;
  const primaryCtaLabel = completedCount > 0 ? 'Continue Setup' : 'Get Started';

  const handleGetStarted = async () => {
    if (isNavigating) return;
    setIsNavigating(true);
    try {
      await startOnboarding();
      navigate(nextStepRoute);
    } finally {
      setIsNavigating(false);
    }
  };

  const handleSkipForNow = async () => {
    if (isNavigating) return;
    setIsNavigating(true);
    try {
      await skipOnboarding();
      navigate(WORKSPACE_ROUTES.DASHBOARD);
    } finally {
      setIsNavigating(false);
    }
  };

  return (
    <OnboardingLayout
      progressLabel={progressLabel}
      progressPercent={progressPercent}
      onSkip={handleSkipForNow}
    >
      <div className="max-w-[1120px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        {isCheckingStatus ? (
          <div
            role="status"
            aria-live="polite"
            className="max-w-md mx-auto bg-surface border border-border rounded-md p-6 flex items-center justify-center gap-3"
          >
            <span
              className="material-symbols-outlined text-[20px] text-primary animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <span className="font-body text-body-md text-text-secondary">
              Loading your onboarding progress...
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left Editorial Welcome & Primary Action (5 cols) */}
            <section className="lg:col-span-5 flex flex-col gap-6">
              <div className="flex flex-col gap-3">
                <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-soft-teal text-primary-navy">
                  <span
                    className="material-symbols-outlined text-[16px] text-primary"
                    aria-hidden="true"
                  >
                    waving_hand
                  </span>
                  <span className="font-label text-label-md">{welcomeBadgeLabel}</span>
                </div>

                <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-primary-navy text-balance">
                  Let&apos;s Build Your Personal Study System.
                </h1>

                <p className="font-body text-body-lg text-text-secondary text-pretty">
                  A brief guided setup helps tailor your subjects, deadlines, and weekly
                  availability—so every study plan reflects your actual semester workload.
                </p>
              </div>

              {/* Estimated Setup Duration */}
              <div className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded bg-surface border border-border self-start">
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  aria-hidden="true"
                >
                  schedule
                </span>
                <span className="font-body text-body-sm text-text-secondary">
                  Estimated setup time:{' '}
                  <strong className="text-on-surface font-medium tabular-nums">
                    ~3–5 minutes
                  </strong>
                </span>
              </div>

              {/* Primary & Secondary Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={isNavigating}
                  aria-busy={isNavigating}
                  onClick={handleGetStarted}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span className="font-label text-label-lg">{primaryCtaLabel}</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isNavigating}
                  onClick={handleSkipForNow}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span className="font-label text-label-lg">Explore workspace first</span>
                </button>
              </div>

              <p className="font-body text-body-sm text-text-secondary">
                You can pause anytime and finish configuring your subjects or availability later
                from your workspace.
              </p>
            </section>

            {/* Right Four-Step Setup Preview (7 cols) */}
            <section
              aria-label="Four-step setup overview"
              className="lg:col-span-7 bg-surface border border-border rounded-md overflow-hidden"
            >
              <header className="px-6 py-4 bg-primary-navy text-on-primary-navy flex items-center justify-between gap-4">
                <div className="flex flex-col">
                  <h2 className="font-headline text-title-md text-on-primary-navy">
                    What we will set up together
                  </h2>
                  <span className="font-body text-body-sm text-on-primary-navy/80">
                    Four quick steps to personalize your planner
                  </span>
                </div>
                <span className="font-label text-label-md text-on-primary-navy/90 tabular-nums whitespace-nowrap">
                  {totalSteps} steps
                </span>
              </header>

              <ol className="divide-y divide-border">
                {ONBOARDING_OVERVIEW_STEPS.map((step, index) => {
                  const isCompleted = completedSteps.includes(step.key);
                  const isNextUp =
                    !isCompleted &&
                    ONBOARDING_OVERVIEW_STEPS.slice(0, index).every((prev) =>
                      completedSteps.includes(prev.key)
                    );

                  const badgeTone = isCompleted
                    ? 'bg-soft-green text-on-soft-green'
                    : isNextUp
                      ? 'bg-soft-teal text-primary-navy'
                      : 'bg-surface-subtle text-text-secondary';

                  const iconTone = isCompleted
                    ? 'text-success'
                    : isNextUp
                      ? 'text-primary'
                      : 'text-text-secondary';

                  return (
                    <li key={step.key} className="p-5 sm:px-6 flex items-start gap-4">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-headline text-title-sm shrink-0 tabular-nums ${badgeTone}`}
                      >
                        {isCompleted ? (
                          <span
                            className="material-symbols-outlined text-[18px]"
                            aria-hidden="true"
                          >
                            check
                          </span>
                        ) : (
                          step.number
                        )}
                      </div>
                      <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-headline text-title-sm text-primary-navy">
                            {step.title}
                          </h3>
                          <span
                            className={`material-symbols-outlined text-[18px] shrink-0 ${iconTone}`}
                            aria-hidden="true"
                          >
                            {step.icon}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-text-secondary text-pretty">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
        )}
      </div>
    </OnboardingLayout>
  );
}
