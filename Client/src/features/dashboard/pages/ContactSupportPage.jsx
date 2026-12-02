import { Link } from 'react-router-dom';
import { PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import PublicLayout from '../../../components/layout/PublicLayout';
import { useContactSupport } from '../hooks/useContactSupport';
import {
  SUPPORT_FIELD_LIMITS,
  SUPPORT_INQUIRY_CATEGORIES,
} from '../validations/supportValidation';

/**
 * Screen 50 — Contact Support (`/contact`).
 * Public and authenticated support intake form with strict client/server validation,
 * duplicate submission protection, authenticated user association, and honest
 * server-confirmed submission and error states.
 */
export default function ContactSupportPage() {
  const {
    isAuthenticated,
    authenticatedEmail,
    formValues,
    fieldErrors,
    submitError,
    isSubmitting,
    submissionResult,
    handleFieldChange,
    handleSubmit,
    resetForNewMessage,
  } = useContactSupport();

  return (
    <PublicLayout>
      {/* Page Header */}
      <section className="bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="max-w-2xl flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Support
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
              Contact &amp; Support
            </h1>
            <p className="font-body text-body-lg text-text-secondary text-pretty">
              Need help with your study planner, account access, or subscription? Send us a message
              with the details below.
            </p>
          </div>
        </div>
      </section>

      {/* Main 12-Col Support Layout */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left 7 Columns: Contact Form Card */}
          <div className="lg:col-span-7 bg-surface border border-border rounded-md p-6 sm:p-8">
            {submissionResult ? (
              /* Server-Confirmed Submission State */
              <div className="flex flex-col gap-4 py-4" role="status" aria-live="polite">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-soft-green text-on-soft-green">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    check_circle
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <h2 className="font-headline text-headline-md text-primary-navy">
                    Support request submitted
                  </h2>
                  <p className="font-body text-body-md text-text-secondary text-pretty">
                    Thank you for reaching out. Your inquiry has been recorded, and we will follow
                    up at{' '}
                    <strong className="text-on-surface font-medium">
                      {submissionResult.email || 'your email address'}
                    </strong>
                    .
                  </p>
                  {submissionResult.ticketId ? (
                    <p className="font-label text-label-md text-text-secondary pt-1">
                      Reference ID:{' '}
                      <span className="font-mono text-primary-navy">
                        {submissionResult.ticketId}
                      </span>
                    </p>
                  ) : null}
                </div>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={resetForNewMessage}
                    className="inline-flex items-center justify-center px-4 py-2 rounded border border-border bg-surface text-on-surface font-label text-label-lg hover:bg-surface-subtle transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                  >
                    Send another message
                  </button>
                  <Link
                    to={PUBLIC_ROUTES.FAQ}
                    className="inline-flex items-center justify-center px-4 py-2 rounded font-label text-label-lg text-primary hover:underline"
                  >
                    Browse FAQ &amp; Help Center
                  </Link>
                </div>
              </div>
            ) : (
              /* Contact Form */
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
                  <h2 className="font-headline text-headline-sm text-primary-navy">
                    Send a support request
                  </h2>
                  <span className="font-body text-body-sm text-text-secondary">
                    <span className="text-error font-semibold" aria-hidden="true">
                      *
                    </span>{' '}
                    Required fields
                  </span>
                </div>

                {isAuthenticated && authenticatedEmail ? (
                  <div className="px-3.5 py-2.5 rounded bg-soft-teal/40 border border-primary/25 flex items-center gap-2 font-body text-body-sm text-primary-navy">
                    <span
                      className="material-symbols-outlined text-[18px] text-primary shrink-0"
                      aria-hidden="true"
                    >
                      verified_user
                    </span>
                    <span>
                      Signed in as <strong className="font-medium">{authenticatedEmail}</strong> —
                      this request will be associated with your student account.
                    </span>
                  </div>
                ) : null}

                {/* Honest Backend Submission Error Banner */}
                {submitError ? (
                  <div
                    role="alert"
                    aria-live="assertive"
                    className="p-4 rounded bg-soft-red border border-error/35 text-on-soft-red flex items-start gap-3"
                  >
                    <span
                      className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      error
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-title text-title-sm">{submitError.title}</span>
                      <p className="font-body text-body-sm text-pretty">{submitError.message}</p>
                      {submitError.requestId ? (
                        <span className="font-label text-label-md opacity-80">
                          Reference ID: <span className="font-mono">{submitError.requestId}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* Full Name & Email Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="full-name" className="font-label text-label-md text-on-surface">
                      Full name{' '}
                      <span className="text-error" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="full-name"
                      name="fullName"
                      type="text"
                      required
                      aria-required="true"
                      aria-invalid={fieldErrors.fullName ? 'true' : undefined}
                      aria-describedby={fieldErrors.fullName ? 'error-full-name' : undefined}
                      maxLength={SUPPORT_FIELD_LIMITS.fullNameMax}
                      disabled={isSubmitting}
                      value={formValues.fullName}
                      onChange={(event) => handleFieldChange('fullName', event.target.value)}
                      placeholder="Elena Sato"
                      className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60 ${
                        fieldErrors.fullName ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.fullName ? (
                      <p id="error-full-name" role="alert" className="font-body text-body-sm text-error">
                        {fieldErrors.fullName}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="email" className="font-label text-label-md text-on-surface">
                      Email address{' '}
                      <span className="text-error" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      required
                      aria-required="true"
                      aria-invalid={fieldErrors.email ? 'true' : undefined}
                      aria-describedby={fieldErrors.email ? 'error-email' : undefined}
                      maxLength={SUPPORT_FIELD_LIMITS.emailMax}
                      disabled={isSubmitting}
                      value={formValues.email}
                      onChange={(event) => handleFieldChange('email', event.target.value)}
                      placeholder="elena.sato@university.edu"
                      className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60 ${
                        fieldErrors.email ? 'border-error' : 'border-border'
                      }`}
                    />
                    {fieldErrors.email ? (
                      <p id="error-email" role="alert" className="font-body text-body-sm text-error">
                        {fieldErrors.email}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Inquiry Category */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="category" className="font-label text-label-md text-on-surface">
                    Inquiry category{' '}
                    <span className="text-error" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <select
                    id="category"
                    name="category"
                    required
                    aria-required="true"
                    aria-invalid={fieldErrors.category ? 'true' : undefined}
                    aria-describedby={fieldErrors.category ? 'error-category' : undefined}
                    disabled={isSubmitting}
                    value={formValues.category}
                    onChange={(event) => handleFieldChange('category', event.target.value)}
                    className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60 ${
                      fieldErrors.category ? 'border-error' : 'border-border'
                    }`}
                  >
                    <option value="">Select a category</option>
                    {SUPPORT_INQUIRY_CATEGORIES.map((category) => (
                      <option key={category.value} value={category.value}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category ? (
                    <p id="error-category" role="alert" className="font-body text-body-sm text-error">
                      {fieldErrors.category}
                    </p>
                  ) : null}
                </div>

                {/* Subject */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="subject" className="font-label text-label-md text-on-surface">
                    Subject{' '}
                    <span className="text-error" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="subject"
                    name="subject"
                    type="text"
                    required
                    aria-required="true"
                    aria-invalid={fieldErrors.subject ? 'true' : undefined}
                    aria-describedby={fieldErrors.subject ? 'error-subject' : undefined}
                    maxLength={SUPPORT_FIELD_LIMITS.subjectMax}
                    disabled={isSubmitting}
                    value={formValues.subject}
                    onChange={(event) => handleFieldChange('subject', event.target.value)}
                    placeholder="Brief summary of your question or issue"
                    className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60 ${
                      fieldErrors.subject ? 'border-error' : 'border-border'
                    }`}
                  />
                  {fieldErrors.subject ? (
                    <p id="error-subject" role="alert" className="font-body text-body-sm text-error">
                      {fieldErrors.subject}
                    </p>
                  ) : null}
                </div>

                {/* Detailed Message */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="message" className="font-label text-label-md text-on-surface">
                      Detailed message{' '}
                      <span className="text-error" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <span className="font-label text-label-sm text-text-muted tabular-nums">
                      {formValues.message.length}/{SUPPORT_FIELD_LIMITS.messageMax}
                    </span>
                  </div>
                  <textarea
                    id="message"
                    name="message"
                    rows={5}
                    required
                    aria-required="true"
                    aria-invalid={fieldErrors.message ? 'true' : undefined}
                    aria-describedby={fieldErrors.message ? 'error-message' : undefined}
                    maxLength={SUPPORT_FIELD_LIMITS.messageMax}
                    disabled={isSubmitting}
                    value={formValues.message}
                    onChange={(event) => handleFieldChange('message', event.target.value)}
                    placeholder="Describe what you were trying to do, any error messages you saw, or how we can help..."
                    className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60 ${
                      fieldErrors.message ? 'border-error' : 'border-border'
                    }`}
                  />
                  {fieldErrors.message ? (
                    <p id="error-message" role="alert" className="font-body text-body-sm text-error">
                      {fieldErrors.message}
                    </p>
                  ) : null}
                </div>

                {/* Submit Action */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                  <p className="font-body text-body-sm text-text-secondary">
                    By submitting, you agree to our{' '}
                    <Link to={PUBLIC_ROUTES.PRIVACY} className="text-primary hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isSubmitting ? (
                      <span
                        className="material-symbols-outlined text-[18px] animate-spin"
                        aria-hidden="true"
                      >
                        progress_activity
                      </span>
                    ) : null}
                    <span className="font-label text-label-lg">
                      {isSubmitting ? 'Sending Request...' : 'Send Support Request'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Right 5 Columns: Support Information, FAQ Shortcut & Legal Links */}
          <aside className="lg:col-span-5 flex flex-col gap-6">
            {/* How to Get Help */}
            <section className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
              <div className="flex items-center gap-2.5 text-primary-navy">
                <span
                  className="material-symbols-outlined text-[20px] text-primary"
                  aria-hidden="true"
                >
                  support_agent
                </span>
                <h2 className="font-headline text-title-md text-primary-navy">How we can help</h2>
              </div>
              <p className="font-body text-body-md text-text-secondary text-pretty">
                Use this form for account assistance, study planner questions, subscription
                inquiries, or bug reports. Including your inquiry category and clear details helps
                us review your request efficiently.
              </p>
              <ul className="flex flex-col gap-2.5 pt-2 border-t border-border">
                <li className="flex items-start gap-2.5 font-body text-body-sm text-text-secondary">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary shrink-0"
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <span>
                    Use the email address associated with your student account when asking about
                    account or subscription status.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 font-body text-body-sm text-text-secondary">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary shrink-0"
                    aria-hidden="true"
                  >
                    bug_report
                  </span>
                  <span>
                    For technical issues, mention the screen you were on and what action triggered
                    the issue.
                  </span>
                </li>
              </ul>
            </section>

            {/* FAQ Shortcut */}
            <section
              id="faq-shortcut"
              className="bg-surface border border-border rounded-md p-6 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="material-symbols-outlined text-[20px] text-primary"
                  aria-hidden="true"
                >
                  help
                </span>
                <h2 className="font-headline text-title-md text-primary-navy">
                  Looking for a quick answer?
                </h2>
              </div>
              <p className="font-body text-body-md text-text-secondary text-pretty">
                Browse the Help Center for step-by-step guidance on subjects, AI study plans, and
                Free versus Premium accounts.
              </p>
              <div className="pt-1">
                <Link
                  to={PUBLIC_ROUTES.FAQ}
                  className="inline-flex items-center gap-1.5 font-label text-label-lg text-primary hover:underline"
                >
                  <span>Visit FAQ &amp; Help Center</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>
            </section>

            {/* Policies & Legal */}
            <section className="bg-surface border border-border rounded-md p-6 flex flex-col gap-3">
              <h2 className="font-headline text-title-sm text-primary-navy">Policies &amp; Terms</h2>
              <div className="flex flex-col gap-2">
                <Link
                  to={PUBLIC_ROUTES.PRIVACY}
                  className="flex items-center justify-between py-1.5 font-body text-body-md text-text-secondary hover:text-primary transition-colors duration-state-change"
                >
                  <span>Privacy Policy</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    chevron_right
                  </span>
                </Link>
                <Link
                  to={PUBLIC_ROUTES.TERMS}
                  className="flex items-center justify-between py-1.5 font-body text-body-md text-text-secondary hover:text-primary transition-colors duration-state-change border-t border-border pt-2.5"
                >
                  <span>Terms of Service</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    chevron_right
                  </span>
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}
