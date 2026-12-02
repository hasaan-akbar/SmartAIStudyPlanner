import { resolveEffectiveChannelStatus } from '../validations/notificationSettingsUtils';

function StatusBadge({ label, tone = 'neutral' }) {
  const toneClass =
    tone === 'green'
      ? 'bg-soft-green text-on-soft-green'
      : tone === 'amber'
        ? 'bg-soft-amber text-on-soft-amber'
        : tone === 'red'
          ? 'bg-soft-red text-on-soft-red'
          : 'bg-surface-subtle text-primary-navy';

  return (
    <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${toneClass}`}>
      {label}
    </span>
  );
}

/**
 * Stitch-faithful 3-group Notification Settings Form (Channels, Academic Alerts, Account/Subscription Alerts)
 * with explicit browser permission consent and honest server-capability enforcement.
 */
export default function NotificationSettingsForm({
  savedSettings,
  draftSettings,
  capabilities,
  resolvedEmail,
  browserPermission,
  browserConsentOpen,
  isRequestingPermission,
  browserNotice,
  hasLoadedFromServer,
  hasUnsavedChanges,
  hasAnyActiveDeliveryChannel,
  isSaving,
  onToggleChannel,
  onToggleAlert,
  onConfirmBrowserConsent,
  onCancelBrowserConsent,
  onDiscardChanges,
  onSave,
}) {
  const inAppStatus = resolveEffectiveChannelStatus({
    channelKey: 'inApp',
    savedValue: savedSettings?.channels?.inApp,
    draftValue: draftSettings.channels.inApp,
    serverSupported: capabilities.inApp,
    hasLoadedFromServer,
  });

  const emailStatus = resolveEffectiveChannelStatus({
    channelKey: 'email',
    savedValue: savedSettings?.channels?.email,
    draftValue: draftSettings.channels.email,
    serverSupported: capabilities.email,
    emailVerified: capabilities.emailVerified,
    hasLoadedFromServer,
  });

  const browserStatus = resolveEffectiveChannelStatus({
    channelKey: 'browser',
    savedValue: savedSettings?.channels?.browser,
    draftValue: draftSettings.channels.browser,
    serverSupported: capabilities.browser,
    browserPermission,
    hasLoadedFromServer,
  });

  const smsSupported = Boolean(capabilities.sms);
  const emailDisabled = isSaving || !capabilities.email || !capabilities.emailVerified;
  const inAppDisabled = isSaving || !capabilities.inApp;
  const browserDisabled =
    isSaving ||
    !capabilities.browser ||
    browserPermission === 'unsupported' ||
    browserPermission === 'denied';

  const handleSubmit = (event) => {
    event.preventDefault();
    onSave();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
      {/* Group 1: Available Notification Channels */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
        aria-labelledby="channels-heading"
      >
        <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
          <h2 id="channels-heading" className="font-headline text-title-md text-primary-navy">
            Available notification channels
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Control how Smart AI Study Planner reaches you. Changes only take effect after saving.
          </p>
        </div>

        <div className="divide-y divide-border">
          {/* In-App Notifications */}
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="ch-inapp"
                  className={`font-label text-label-lg ${
                    inAppDisabled ? 'text-text-secondary' : 'text-primary-navy cursor-pointer'
                  }`}
                >
                  In-App Notifications
                </label>
                {inAppStatus.status === 'pending_save' || inAppStatus.status === 'unsupported' ? (
                  <StatusBadge label={inAppStatus.label} tone={inAppStatus.tone} />
                ) : null}
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                Delivered to your Notifications Centre and header bell.
              </span>
            </div>
            <input
              id="ch-inapp"
              type="checkbox"
              checked={Boolean(capabilities.inApp && draftSettings.channels.inApp)}
              disabled={inAppDisabled}
              onChange={() => onToggleChannel('inApp')}
              className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:bg-surface-subtle disabled:cursor-not-allowed"
            />
          </div>

          {/* Email Channel */}
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="ch-email"
                  className={`font-label text-label-lg ${
                    emailDisabled ? 'text-text-secondary' : 'text-primary-navy cursor-pointer'
                  }`}
                >
                  {resolvedEmail ? `Email (${resolvedEmail})` : 'Email Notifications'}
                </label>
                {emailStatus.status === 'pending_save' ||
                emailStatus.status === 'unsupported' ||
                emailStatus.status === 'unverified' ? (
                  <StatusBadge label={emailStatus.label} tone={emailStatus.tone} />
                ) : null}
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                {!capabilities.email
                  ? 'Email notification delivery is currently disabled on the server.'
                  : !capabilities.emailVerified
                    ? 'Verify your account email address before enabling email reminders.'
                    : 'Daily digests, deadline warnings, and billing receipts.'}
              </span>
            </div>
            <input
              id="ch-email"
              type="checkbox"
              checked={Boolean(
                capabilities.email && capabilities.emailVerified && draftSettings.channels.email
              )}
              disabled={emailDisabled}
              onChange={() => onToggleChannel('email')}
              className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:bg-surface-subtle disabled:cursor-not-allowed"
            />
          </div>

          {/* Browser Notifications (Explicit Consent Required) */}
          <div className="py-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="ch-browser"
                    className={`font-label text-label-lg ${
                      browserDisabled ? 'text-text-secondary' : 'text-primary-navy cursor-pointer'
                    }`}
                  >
                    Browser Notifications
                  </label>
                  <StatusBadge label={browserStatus.label} tone={browserStatus.tone} />
                </div>
                <span className="font-body text-body-sm text-text-secondary">
                  {browserPermission === 'denied'
                    ? 'Blocked in browser site settings. Re-enable notifications for this site to turn on desktop alerts.'
                    : browserPermission === 'unsupported'
                      ? 'Desktop notification alerts are not supported by this browser.'
                      : !capabilities.browser
                        ? 'Browser notification delivery is not enabled on the server.'
                        : 'Desktop pop-up alerts for imminent focus sessions while the web workspace is open. Browser permission is requested only with your consent.'}
                </span>
              </div>
              <input
                id="ch-browser"
                type="checkbox"
                checked={Boolean(
                  capabilities.browser &&
                    browserPermission === 'granted' &&
                    draftSettings.channels.browser
                )}
                disabled={browserDisabled}
                onChange={() => onToggleChannel('browser')}
                className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:bg-surface-subtle disabled:cursor-not-allowed"
              />
            </div>

            {/* Explicit Consent Confirmation Panel before calling Notification.requestPermission() */}
            {browserConsentOpen ? (
              <div
                role="region"
                aria-label="Browser notification permission consent"
                className="rounded border border-primary/30 bg-soft-teal/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-md text-primary-navy">
                    Allow browser notification prompts?
                  </span>
                  <span className="font-body text-body-sm text-text-secondary">
                    Your browser will ask you to confirm permission. Alerts remain off until
                    permission is granted and you save preferences.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRequestingPermission}
                    onClick={onCancelBrowserConsent}
                    className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isRequestingPermission}
                    onClick={onConfirmBrowserConsent}
                    className="h-8 px-3 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md cursor-pointer disabled:opacity-50"
                  >
                    {isRequestingPermission ? 'Requesting...' : 'Continue to Browser Prompt'}
                  </button>
                </div>
              </div>
            ) : null}

            {browserNotice ? (
              <p className="font-body text-body-sm text-text-secondary bg-surface-subtle/70 border border-border rounded px-3 py-2">
                {browserNotice}
              </p>
            ) : null}
          </div>

          {/* SMS / Mobile Push (Unsupported / Disabled State) */}
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label text-label-lg text-text-secondary">
                  SMS &amp; Mobile Push
                </span>
                <StatusBadge label={smsSupported ? 'Available' : 'Unsupported'} tone="neutral" />
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                Not available in the web workspace.
              </span>
            </div>
            <input
              type="checkbox"
              checked={false}
              disabled
              aria-label="SMS and Mobile Push (unsupported)"
              className="h-5 w-5 rounded border-border bg-surface-subtle text-text-muted cursor-not-allowed shrink-0"
            />
          </div>
        </div>

        {!hasAnyActiveDeliveryChannel ? (
          <div
            role="status"
            className="rounded border border-warning/35 bg-soft-amber px-3.5 py-2.5 flex items-start gap-2.5 text-on-soft-amber"
          >
            <span
              className="material-symbols-outlined text-[18px] text-warning shrink-0 mt-0.5"
              aria-hidden="true"
            >
              warning
            </span>
            <span className="font-body text-body-sm">
              All notification delivery channels are currently turned off. You will not receive
              study reminders or deadline alerts until at least one supported channel is enabled and
              saved.
            </span>
          </div>
        ) : null}
      </section>

      {/* Group 2: Study, Exam & Task Alerts */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
        aria-labelledby="academic-alerts-heading"
      >
        <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
          <h2 id="academic-alerts-heading" className="font-headline text-title-md text-primary-navy">
            Study, exam &amp; task alerts
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Choose which academic events trigger reminders.
          </p>
        </div>

        <div className="divide-y divide-border">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="pref-study-reminders"
                  className="font-label text-label-lg text-primary-navy cursor-pointer"
                >
                  Study reminders
                </label>
                {savedSettings &&
                draftSettings.alerts.studyReminders !== savedSettings.alerts.studyReminders ? (
                  <StatusBadge label="Pending save" tone="amber" />
                ) : null}
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                Notify 15 minutes before a confirmed study session starts.
              </span>
            </div>
            <input
              id="pref-study-reminders"
              type="checkbox"
              checked={Boolean(draftSettings.alerts.studyReminders)}
              disabled={isSaving}
              onChange={() => onToggleAlert('studyReminders')}
              className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="pref-exam-reminders"
                  className="font-label text-label-lg text-primary-navy cursor-pointer"
                >
                  Exam reminders
                </label>
                {savedSettings &&
                draftSettings.alerts.examReminders !== savedSettings.alerts.examReminders ? (
                  <StatusBadge label="Pending save" tone="amber" />
                ) : null}
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                Countdown alerts 7 days and 24 hours before scheduled examinations.
              </span>
            </div>
            <input
              id="pref-exam-reminders"
              type="checkbox"
              checked={Boolean(draftSettings.alerts.examReminders)}
              disabled={isSaving}
              onChange={() => onToggleAlert('examReminders')}
              className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="pref-task-deadlines"
                  className="font-label text-label-lg text-primary-navy cursor-pointer"
                >
                  Task deadlines
                </label>
                {savedSettings &&
                draftSettings.alerts.taskDeadlines !== savedSettings.alerts.taskDeadlines ? (
                  <StatusBadge label="Pending save" tone="amber" />
                ) : null}
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                Alerts 24 hours before due dates and daily summary of overdue tasks.
              </span>
            </div>
            <input
              id="pref-task-deadlines"
              type="checkbox"
              checked={Boolean(draftSettings.alerts.taskDeadlines)}
              disabled={isSaving}
              onChange={() => onToggleAlert('taskDeadlines')}
              className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>
        </div>
      </section>

      {/* Group 3: Account & Subscription Notifications */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
        aria-labelledby="account-alerts-heading"
      >
        <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
          <h2 id="account-alerts-heading" className="font-headline text-title-md text-primary-navy">
            Account &amp; subscription notifications
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Security, sign-in activity, and billing updates.
          </p>
        </div>

        <div className="divide-y divide-border">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="pref-account-alerts"
                  className="font-label text-label-lg text-primary-navy cursor-pointer"
                >
                  Account notifications
                </label>
                <StatusBadge label="Recommended" tone="neutral" />
                {savedSettings &&
                draftSettings.alerts.accountAlerts !== savedSettings.alerts.accountAlerts ? (
                  <StatusBadge label="Pending save" tone="amber" />
                ) : null}
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                New device sign-ins, password resets, and email verification updates.
              </span>
            </div>
            <input
              id="pref-account-alerts"
              type="checkbox"
              checked={Boolean(draftSettings.alerts.accountAlerts)}
              disabled={isSaving}
              onChange={() => onToggleAlert('accountAlerts')}
              className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>

          <div className="py-3.5 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="pref-sub-alerts"
                  className="font-label text-label-lg text-primary-navy cursor-pointer"
                >
                  Subscription notifications
                </label>
                {savedSettings &&
                draftSettings.alerts.subscriptionAlerts !==
                  savedSettings.alerts.subscriptionAlerts ? (
                  <StatusBadge label="Pending save" tone="amber" />
                ) : null}
              </div>
              <span className="font-body text-body-sm text-text-secondary">
                Upcoming renewal notices, invoices, and payment method alerts.
              </span>
            </div>
            <input
              id="pref-sub-alerts"
              type="checkbox"
              checked={Boolean(draftSettings.alerts.subscriptionAlerts)}
              disabled={isSaving}
              onChange={() => onToggleAlert('subscriptionAlerts')}
              className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:cursor-not-allowed"
            />
          </div>
        </div>
      </section>

      {/* Save Action */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {hasUnsavedChanges ? (
          <button
            type="button"
            disabled={isSaving}
            onClick={onDiscardChanges}
            className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-50"
          >
            Discard Changes
          </button>
        ) : null}

        <button
          id="save-notif-btn"
          type="submit"
          disabled={!hasUnsavedChanges || isSaving}
          className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {isSaving ? 'Saving Preferences...' : 'Save Notification Preferences'}
        </button>
      </div>
    </form>
  );
}
