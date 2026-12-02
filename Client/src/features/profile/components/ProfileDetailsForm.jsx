import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { buildTimezoneOptions } from '../../availability/validations/schedulePreferencesValidation';
import { formatAccountCreatedDate } from '../validations/profileValidation';

/**
 * Editable Personal & Academic Identity Form matching Stitch Profile Settings.
 * Explicitly separates personal profile info from term/study targets in Academic Preferences.
 */
export function ProfileDetailsForm({
  formValues,
  fieldErrors,
  isEditing,
  isSaving,
  hasUnsavedChanges,
  fullNameInputRef,
  onUpdateField,
  onCancel,
  onSubmit,
}) {
  const timezoneOptions = useMemo(
    () => buildTimezoneOptions(formValues.timezone),
    [formValues.timezone]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit();
  };

  const baseFieldClass =
    'w-full h-10 px-3 rounded border font-body text-body-md text-primary-navy disabled:text-primary-navy disabled:opacity-90 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors duration-state-change';

  const getFieldClass = (fieldName) =>
    `${baseFieldClass} ${
      fieldErrors[fieldName] ? 'border-error' : 'border-border'
    } ${isEditing ? 'bg-surface' : 'bg-surface-subtle'}`;

  return (
    <form
      id="profile-form"
      onSubmit={handleSubmit}
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-6"
      noValidate
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-title-md text-primary-navy">
            Personal &amp; academic details
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Manage personal identity here. Configure study term, goals, and academic workload in{' '}
            <Link
              to={WORKSPACE_ROUTES.SETTINGS_ACADEMIC}
              className="text-primary hover:text-primary-navy underline font-medium"
            >
              Academic Preferences
            </Link>
            .
          </p>
        </div>
        <span
          id="mode-indicator"
          className="font-label text-label-sm text-text-secondary shrink-0 self-start sm:self-center"
        >
          {isEditing ? 'Editing profile' : 'Read-only view'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Full Name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="full-name" className="font-label text-label-md text-primary-navy">
            Full name
          </label>
          <input
            ref={fullNameInputRef}
            id="full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            value={formValues.fullName}
            disabled={!isEditing || isSaving}
            aria-invalid={Boolean(fieldErrors.fullName)}
            aria-describedby={fieldErrors.fullName ? 'err-full-name' : undefined}
            onChange={(event) => onUpdateField('fullName', event.target.value)}
            className={getFieldClass('fullName')}
          />
          {fieldErrors.fullName ? (
            <span id="err-full-name" className="font-body text-body-sm text-error" role="alert">
              {fieldErrors.fullName}
            </span>
          ) : null}
        </div>

        {/* Email Address */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email-address" className="font-label text-label-md text-primary-navy">
            Email address
          </label>
          <input
            id="email-address"
            name="email"
            type="email"
            autoComplete="email"
            value={formValues.email}
            disabled={!isEditing || isSaving}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'err-email' : undefined}
            onChange={(event) => onUpdateField('email', event.target.value)}
            className={getFieldClass('email')}
          />
          {fieldErrors.email ? (
            <span id="err-email" className="font-body text-body-sm text-error" role="alert">
              {fieldErrors.email}
            </span>
          ) : null}
        </div>

        {/* Academic Program & Level */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="academic-program" className="font-label text-label-md text-primary-navy">
            Academic program &amp; level
          </label>
          <input
            id="academic-program"
            name="academicProgram"
            type="text"
            value={formValues.academicProgram}
            disabled={!isEditing || isSaving}
            aria-invalid={Boolean(fieldErrors.academicProgram)}
            aria-describedby={fieldErrors.academicProgram ? 'err-program' : undefined}
            onChange={(event) => onUpdateField('academicProgram', event.target.value)}
            className={getFieldClass('academicProgram')}
          />
          {fieldErrors.academicProgram ? (
            <span id="err-program" className="font-body text-body-sm text-error" role="alert">
              {fieldErrors.academicProgram}
            </span>
          ) : null}
        </div>

        {/* Institution */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="institution" className="font-label text-label-md text-primary-navy">
            Institution
          </label>
          <input
            id="institution"
            name="institution"
            type="text"
            value={formValues.institution}
            disabled={!isEditing || isSaving}
            aria-invalid={Boolean(fieldErrors.institution)}
            aria-describedby={fieldErrors.institution ? 'err-institution' : undefined}
            onChange={(event) => onUpdateField('institution', event.target.value)}
            className={getFieldClass('institution')}
          />
          {fieldErrors.institution ? (
            <span id="err-institution" className="font-body text-body-sm text-error" role="alert">
              {fieldErrors.institution}
            </span>
          ) : null}
        </div>

        {/* Timezone */}
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="timezone" className="font-label text-label-md text-primary-navy">
            Timezone
          </label>
          <select
            id="timezone"
            name="timezone"
            value={formValues.timezone}
            disabled={!isEditing || isSaving}
            aria-invalid={Boolean(fieldErrors.timezone)}
            aria-describedby={fieldErrors.timezone ? 'err-timezone' : 'timezone-helper'}
            onChange={(event) => onUpdateField('timezone', event.target.value)}
            className={getFieldClass('timezone')}
          >
            {timezoneOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {fieldErrors.timezone ? (
            <span id="err-timezone" className="font-body text-body-sm text-error" role="alert">
              {fieldErrors.timezone}
            </span>
          ) : (
            <span id="timezone-helper" className="font-body text-body-sm text-text-secondary">
              Used for calendar scheduling, study reminders, and deadline calculations.
            </span>
          )}
        </div>
      </div>

      {/* Save & Cancel Controls (visible in Edit mode) */}
      {isEditing ? (
        <div
          id="form-actions"
          className="pt-4 border-t border-border flex items-center justify-end gap-3"
        >
          <button
            id="cancel-edit-btn"
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg cursor-pointer disabled:opacity-60 transition-colors duration-state-change"
          >
            Cancel
          </button>
          <button
            id="save-profile-btn"
            type="submit"
            disabled={isSaving || !hasUnsavedChanges}
            className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {isSaving ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </div>
      ) : null}
    </form>
  );
}

/**
 * Read-only Account Information Metadata Card matching Stitch lines 328-344.
 */
export function AccountInformationCard({ profile }) {
  const authSummary = `${profile?.authProvider || 'Email & Password'} · ${
    profile?.emailVerified ? 'Verified' : 'Unverified'
  }`;

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="account-meta-heading"
    >
      <h2 id="account-meta-heading" className="font-headline text-title-md text-primary-navy">
        Account information
      </h2>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-0.5">
          <dt className="font-label text-label-sm text-text-secondary">Account created</dt>
          <dd className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
            {formatAccountCreatedDate(profile?.createdAt)}
          </dd>
        </div>
        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-0.5">
          <dt className="font-label text-label-sm text-text-secondary">Account ID</dt>
          <dd className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
            {profile?.accountCode || profile?.id || '—'}
          </dd>
        </div>
        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-0.5">
          <dt className="font-label text-label-sm text-text-secondary">Authentication</dt>
          <dd className="font-body text-body-sm font-medium text-primary-navy">{authSummary}</dd>
        </div>
      </dl>
    </section>
  );
}
