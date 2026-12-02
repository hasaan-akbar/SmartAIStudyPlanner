import { PASSWORD_REQUIREMENT_ITEMS } from '../validations/securityValidation';

/**
 * Stitch-faithful Change Password form with live 12-character strong password checklist
 * and show/hide visibility toggles.
 */
export default function ChangePasswordCard({
  formValues,
  visibility,
  passwordRules,
  fieldErrors,
  isSubmitting,
  onUpdateField,
  onToggleVisibility,
  onSubmit,
}) {
  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit();
  };

  const getInputClass = (fieldName) =>
    `w-full h-10 pl-3 pr-10 rounded border bg-surface font-body text-body-md text-primary-navy placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
      fieldErrors[fieldName] ? 'border-error' : 'border-border'
    }`;

  return (
    <form
      id="change-password-form"
      onSubmit={handleSubmit}
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
      noValidate
    >
      <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
        <h2 className="font-headline text-title-md text-primary-navy">Change password</h2>
        <p className="font-body text-body-sm text-text-secondary">
          Choose a strong, unique password you do not use on any other site.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Password Inputs (7 cols) */}
        <div className="md:col-span-7 flex flex-col gap-4">
          {/* Current Password */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="current-password" className="font-label text-label-md text-primary-navy">
              Current password
            </label>
            <div className="relative flex items-center">
              <input
                id="current-password"
                name="currentPassword"
                type={visibility.currentPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your current password"
                value={formValues.currentPassword}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.currentPassword)}
                aria-describedby={fieldErrors.currentPassword ? 'err-current-pw' : undefined}
                onChange={(event) => onUpdateField('currentPassword', event.target.value)}
                className={getInputClass('currentPassword')}
              />
              <button
                type="button"
                aria-label={
                  visibility.currentPassword ? 'Hide current password' : 'Show current password'
                }
                aria-pressed={visibility.currentPassword}
                onClick={() => onToggleVisibility('currentPassword')}
                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-primary-navy cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {visibility.currentPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            {fieldErrors.currentPassword ? (
              <span id="err-current-pw" className="font-body text-body-sm text-error" role="alert">
                {fieldErrors.currentPassword}
              </span>
            ) : null}
          </div>

          {/* New Password */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-password" className="font-label text-label-md text-primary-navy">
              New password
            </label>
            <div className="relative flex items-center">
              <input
                id="new-password"
                name="newPassword"
                type={visibility.newPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Create a new password"
                value={formValues.newPassword}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.newPassword)}
                aria-describedby={fieldErrors.newPassword ? 'err-new-pw' : undefined}
                onChange={(event) => onUpdateField('newPassword', event.target.value)}
                className={getInputClass('newPassword')}
              />
              <button
                type="button"
                aria-label={visibility.newPassword ? 'Hide new password' : 'Show new password'}
                aria-pressed={visibility.newPassword}
                onClick={() => onToggleVisibility('newPassword')}
                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-primary-navy cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {visibility.newPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            {fieldErrors.newPassword ? (
              <span id="err-new-pw" className="font-body text-body-sm text-error" role="alert">
                {fieldErrors.newPassword}
              </span>
            ) : null}
          </div>

          {/* Confirm New Password */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirm-password" className="font-label text-label-md text-primary-navy">
              Confirm new password
            </label>
            <div className="relative flex items-center">
              <input
                id="confirm-password"
                name="confirmPassword"
                type={visibility.confirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={formValues.confirmPassword}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={fieldErrors.confirmPassword ? 'err-confirm-pw' : undefined}
                onChange={(event) => onUpdateField('confirmPassword', event.target.value)}
                className={getInputClass('confirmPassword')}
              />
              <button
                type="button"
                aria-label={
                  visibility.confirmPassword
                    ? 'Hide confirm new password'
                    : 'Show confirm new password'
                }
                aria-pressed={visibility.confirmPassword}
                onClick={() => onToggleVisibility('confirmPassword')}
                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-primary-navy cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {visibility.confirmPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            {fieldErrors.confirmPassword ? (
              <span id="err-confirm-pw" className="font-body text-body-sm text-error" role="alert">
                {fieldErrors.confirmPassword}
              </span>
            ) : null}
          </div>
        </div>

        {/* Password Requirements Box (5 cols) */}
        <div className="md:col-span-5 p-4 rounded bg-background border border-border flex flex-col gap-3">
          <h3 className="font-label text-label-md text-primary-navy">Password requirements</h3>
          <ul className="flex flex-col gap-2 font-body text-body-sm text-text-secondary">
            {PASSWORD_REQUIREMENT_ITEMS.map((item) => {
              const passed = Boolean(passwordRules[item.key]);
              return (
                <li key={item.key} id={item.id} className="flex items-center gap-2">
                  <span
                    className={`material-symbols-outlined text-[16px] shrink-0 ${
                      passed ? 'text-success' : 'text-text-secondary'
                    }`}
                    aria-hidden="true"
                  >
                    {passed ? 'check_circle' : 'radio_button_unchecked'}
                  </span>
                  <span className={passed ? 'text-primary-navy font-medium' : ''}>
                    {item.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {isSubmitting ? 'Updating Password...' : 'Save Password'}
        </button>
      </div>
    </form>
  );
}
