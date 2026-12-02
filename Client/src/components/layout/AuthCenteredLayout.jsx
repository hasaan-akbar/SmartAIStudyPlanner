import { PUBLIC_ROUTES } from '../../app/constants/routes';
import BrandMark from '../shared/BrandMark';

/**
 * Reusable centered single-card authentication shell matching Stitch auth references
 * (forgot_password, reset_password, email_verification, session_expired_unauthorized).
 */
export default function AuthCenteredLayout({ topSlot = null, children }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-background text-on-background font-body">
      <div className="w-full max-w-md flex flex-col gap-8">
        {/* Centered Brand Logo */}
        <div className="flex justify-center">
          <BrandMark size="lg" variant="light" asLink to={PUBLIC_ROUTES.HOME} />
        </div>

        {topSlot}

        {/* Focused Auth Card */}
        <main className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6">
          {children}
        </main>
      </div>
    </div>
  );
}
