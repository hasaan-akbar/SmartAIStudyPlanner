import { Link } from 'react-router-dom';
import { PUBLIC_ROUTES } from '../../app/constants/routes';
import BrandMark from '../shared/BrandMark';

/**
 * Reusable 6/6 split-screen authentication shell matching Stitch auth references
 * (sign_in_login & create_account_registration).
 */
export default function AuthSplitLayout({
  headline,
  subtitle,
  previewCard,
  mobileActionLabel,
  mobileActionTo,
  footerNote,
  children,
}) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background text-on-background font-body">
      {/* Left Brand & Academic Context Panel (6 cols on desktop) */}
      <aside className="lg:col-span-6 bg-primary-navy text-on-primary-navy p-6 sm:p-10 lg:p-14 flex flex-col justify-between gap-10">
        {/* Top Brand Logo + Mobile Switch Link */}
        <div className="flex items-center justify-between gap-4">
          <BrandMark size="md" variant="dark" asLink to={PUBLIC_ROUTES.HOME} />
          {mobileActionLabel && mobileActionTo && (
            <Link
              to={mobileActionTo}
              className="lg:hidden font-label text-label-md text-on-primary-navy/90 hover:text-on-primary-navy underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              {mobileActionLabel}
            </Link>
          )}
        </div>

        {/* Center Headline + Restrained Academic Preview */}
        <div className="flex flex-col gap-8 max-w-lg mx-auto lg:mx-0 w-full">
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-on-primary-navy text-balance">
              {headline}
            </h1>
            <p className="font-body text-body-lg text-on-primary-navy/85 text-pretty">
              {subtitle}
            </p>
          </div>

          {previewCard}
        </div>

        {/* Subtle Legal / Workspace Footer Note */}
        {footerNote && (
          <div className="hidden lg:block font-body text-body-sm text-on-primary-navy/75">
            {footerNote}
          </div>
        )}
      </aside>

      {/* Right Focused Auth Form Panel (6 cols on desktop) */}
      <main className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6">
          {children}
        </div>
      </main>
    </div>
  );
}
