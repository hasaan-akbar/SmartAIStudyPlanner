import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../app/constants/routes';
import BrandMark from '../shared/BrandMark';

/**
 * Reusable onboarding wizard shell (Shell parity across all Stitch onboarding screens).
 */
export default function OnboardingLayout({
  progressLabel = 'Welcome · 0 of 4 steps',
  progressPercent = 10,
  showSkip = true,
  skipLabel = 'Skip for now',
  onSkip = null,
  mainClassName = 'flex-1 flex items-center',
  children,
}) {
  const clampedPercent = Math.max(0, Math.min(100, Number(progressPercent) || 0));

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background font-body">
      {/* Onboarding Top Bar (Focused step progress, no app sidebar) */}
      <header className="bg-surface border-b border-border">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark size="md" variant="light" asLink={false} />

          {/* Step Progress Indicator */}
          <div className="hidden sm:flex items-center gap-3">
            <span className="font-label text-label-md text-text-secondary tabular-nums">
              {progressLabel}
            </span>
            <div
              className="w-32 h-1.5 rounded-full bg-surface-subtle overflow-hidden"
              role="progressbar"
              aria-valuenow={clampedPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Onboarding setup progress"
            >
              <div
                className="h-full bg-primary rounded-full transition-[width] duration-surface-enter ease-surface-enter"
                style={{ width: `${clampedPercent}%` }}
              />
            </div>
          </div>

          {/* Skip Option */}
          {showSkip ? (
            onSkip ? (
              <button
                type="button"
                onClick={onSkip}
                className="font-label text-label-lg text-text-secondary hover:text-primary transition-colors duration-state-change whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                {skipLabel}
              </button>
            ) : (
              <Link
                to={WORKSPACE_ROUTES.DASHBOARD}
                className="font-label text-label-lg text-text-secondary hover:text-primary transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                {skipLabel}
              </Link>
            )
          ) : (
            <span className="w-16" aria-hidden="true" />
          )}
        </div>
      </header>

      <main className={mainClassName}>{children}</main>
    </div>
  );
}
