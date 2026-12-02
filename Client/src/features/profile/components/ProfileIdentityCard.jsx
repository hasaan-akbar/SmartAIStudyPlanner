import { useRef } from 'react';
import { getUserInitials } from '../../dashboard/services/dashboardService';
import { ALLOWED_AVATAR_MIME_TYPES } from '../validations/profileValidation';

/**
 * Account Identity Summary Card matching Stitch Profile Settings.
 * Supports validated profile image upload/removal when in edit mode and supported by server.
 */
export default function ProfileIdentityCard({
  profile,
  isEditing,
  isUploadingAvatar,
  avatarError,
  onSelectAvatar,
  onRemoveAvatar,
}) {
  const fileInputRef = useRef(null);
  const initials = getUserInitials(profile?.fullName);
  const canUploadAvatar = profile?.capabilities?.avatarUpload !== false;

  const academicSummary = [profile?.academicProgram, profile?.institution]
    .filter(Boolean)
    .join(' · ');

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      onSelectAvatar(file);
    }
  };

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="identity-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          {profile?.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={`${profile.fullName || 'Student'} profile`}
              className="w-16 h-16 rounded-full object-cover border border-border shrink-0"
            />
          ) : (
            <div
              className="w-16 h-16 rounded-full bg-primary-navy text-on-primary-navy flex items-center justify-center font-headline text-headline-md shrink-0"
              aria-hidden="true"
            >
              {initials}
            </div>
          )}

          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="identity-heading"
                className="font-headline text-headline-sm text-primary-navy truncate"
              >
                {profile?.fullName || 'Student Account'}
              </h2>

              {profile?.emailVerified ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                    verified
                  </span>
                  <span>Verified</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm">
                  <span>Email unverified</span>
                </span>
              )}

              {profile?.planTier ? (
                <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
                  {profile.planTier}
                </span>
              ) : null}
            </div>

            <span id="summary-email" className="font-body text-body-sm text-text-secondary truncate">
              {profile?.email || 'No email recorded'}
            </span>

            {academicSummary ? (
              <span
                id="summary-academic"
                className="font-body text-body-sm text-primary-navy font-medium truncate"
              >
                {academicSummary}
              </span>
            ) : null}
          </div>
        </div>

        {isEditing && canUploadAvatar ? (
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_AVATAR_MIME_TYPES.join(',')}
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Upload profile photo"
            />
            <button
              id="change-avatar-btn"
              type="button"
              disabled={isUploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors duration-state-change"
            >
              {isUploadingAvatar ? 'Uploading...' : 'Change photo'}
            </button>
            {profile?.avatarUrl ? (
              <button
                type="button"
                disabled={isUploadingAvatar}
                onClick={onRemoveAvatar}
                className="h-9 px-3 rounded border border-border bg-surface text-error hover:bg-soft-red/40 font-label text-label-md whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors duration-state-change"
              >
                Remove
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {avatarError ? (
        <div
          role="alert"
          className="rounded border border-error/30 bg-soft-red px-3.5 py-2.5 flex items-center gap-2 text-on-soft-red font-body text-body-sm"
        >
          <span className="material-symbols-outlined text-[18px] text-error shrink-0" aria-hidden="true">
            error
          </span>
          <span>{avatarError}</span>
        </div>
      ) : null}
    </section>
  );
}
