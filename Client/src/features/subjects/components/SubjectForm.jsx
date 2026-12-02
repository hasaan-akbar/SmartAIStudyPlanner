import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  MAX_SUBJECT_CODE_LENGTH,
  MAX_SUBJECT_NAME_LENGTH,
  MAX_SUBJECT_NOTES_LENGTH,
  MAX_WEEKLY_TARGET_HOURS,
  MIN_WEEKLY_TARGET_HOURS,
  SUBJECT_COLOR_OPTIONS,
  SUBJECT_DIFFICULTY_OPTIONS,
  validateSubjectForm,
} from '../validations/subjectValidation';

/**
 * Single reusable Create / Edit Subject form shared across full-page and modal workflows.
 * Reproduces Stitch add_edit_subject/code.html fields, typography, spacing, and interactions.
 */
export default function SubjectForm({
  mode = 'create',
  initialSubject = null,
  existingSubjects = [],
  cancelTo = WORKSPACE_ROUTES.SUBJECTS,
  onCancel = null,
  onSubmit,
  onRequestArchive = null,
  onRequestDelete = null,
  autoFocusName = true,
}) {
  const isEditMode = mode === 'edit' || Boolean(initialSubject);
  const nameInputRef = useRef(null);

  const [name, setName] = useState(initialSubject?.name ?? '');
  const [code, setCode] = useState(initialSubject?.code ?? '');
  const [difficulty, setDifficulty] = useState(initialSubject?.difficulty ?? 'Challenging');
  const [targetHours, setTargetHours] = useState(
    initialSubject ? initialSubject.targetHours.toFixed(1) : '5.0'
  );
  const [color, setColor] = useState(initialSubject?.color ?? 'teal');
  const [description, setDescription] = useState(initialSubject?.description ?? '');
  const [isActive, setIsActive] = useState(initialSubject ? !initialSubject.archived : true);

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (autoFocusName && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [autoFocusName]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const formValues = {
      name,
      code,
      difficulty,
      targetHours,
      color,
      description,
      archived: isEditMode ? !isActive : false,
      status: isEditMode ? (isActive ? 'active' : 'archived') : 'active',
    };

    const validation = validateSubjectForm(formValues, {
      existingSubjects,
      excludeId: initialSubject?.id ?? null,
    });

    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      setSubmitError(null);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      await onSubmit(formValues);
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      }
      setSubmitError({
        code: err?.code || 'SUBJECT_SAVE_FAILED',
        title: err?.title || 'Could not save subject',
        message:
          err?.message ||
          'The backend could not save this subject right now. Your inputs have been preserved.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isQuotaError = submitError?.code === 'QUOTA_EXCEEDED';

  return (
    <div className="flex flex-col gap-5">
      {submitError && (
        <div
          role="alert"
          className="p-3.5 rounded border border-error/30 bg-soft-red/70 text-on-soft-red flex items-start gap-2.5"
        >
          <span className="material-symbols-outlined text-[18px] mt-0.5 shrink-0" aria-hidden="true">
            error
          </span>
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-label-md">{submitError.title}</span>
            <span className="font-body text-body-sm">{submitError.message}</span>
            {submitError.requestId && (
              <span className="font-label text-label-sm opacity-80 tabular-nums">
                Reference ID: {submitError.requestId}
              </span>
            )}
            {isQuotaError && (
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="font-label text-label-md text-primary underline w-fit mt-0.5"
              >
                View plan limits &amp; upgrade options
              </Link>
            )}
          </div>
        </div>
      )}

      <form id="subject-detail-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        {/* Subject Name & Optional Code */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label htmlFor="subject-name" className="font-label text-label-md text-on-surface">
              Subject name <span className="text-error" aria-hidden="true">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="subject-name"
              type="text"
              required
              aria-required="true"
              disabled={isSubmitting}
              maxLength={MAX_SUBJECT_NAME_LENGTH}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'err-name' : undefined}
              placeholder="e.g., Operating Systems"
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {fieldErrors.name && (
              <p id="err-name" className="font-body text-body-sm text-error">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="subject-code" className="font-label text-label-md text-on-surface">
              Code <span className="font-body text-body-sm text-text-secondary">(optional)</span>
            </label>
            <input
              id="subject-code"
              type="text"
              disabled={isSubmitting}
              maxLength={MAX_SUBJECT_CODE_LENGTH}
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                if (fieldErrors.code) {
                  setFieldErrors((prev) => ({ ...prev, code: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.code)}
              aria-describedby={fieldErrors.code ? 'err-code' : undefined}
              placeholder="e.g., CS 451"
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {fieldErrors.code && (
              <p id="err-code" className="font-body text-body-sm text-error">
                {fieldErrors.code}
              </p>
            )}
          </div>
        </div>

        {/* Difficulty & Target Study Hours */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div className="sm:col-span-7 flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Difficulty</span>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Difficulty level">
              {SUBJECT_DIFFICULTY_OPTIONS.map((option) => {
                const selected = difficulty === option.value;
                return (
                  <label
                    key={option.value}
                    className={`diff-opt min-w-0 flex items-center justify-center h-10 px-2 rounded border cursor-pointer transition-colors duration-state-change focus-within:ring-2 focus-within:ring-primary ${
                      selected
                        ? 'border-primary bg-soft-teal/40'
                        : 'border-border bg-surface hover:border-primary'
                    } ${isSubmitting ? 'opacity-60 pointer-events-none' : ''}`}
                  >
                    <input
                      type="radio"
                      name="difficulty"
                      value={option.value}
                      disabled={isSubmitting}
                      checked={selected}
                      onChange={() => setDifficulty(option.value)}
                      className="sr-only"
                    />
                    <span
                      className={`font-label text-label-md truncate ${
                        selected ? 'text-primary-navy' : 'text-on-surface'
                      }`}
                    >
                      {option.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-5 flex flex-col gap-1.5">
            <label htmlFor="target-hours" className="font-label text-label-md text-on-surface">
              Target hours / week <span className="text-error" aria-hidden="true">*</span>
            </label>
            <div className="flex items-center">
              <input
                id="target-hours"
                type="number"
                disabled={isSubmitting}
                min={MIN_WEEKLY_TARGET_HOURS}
                max={MAX_WEEKLY_TARGET_HOURS}
                step="0.5"
                value={targetHours}
                onChange={(event) => {
                  setTargetHours(event.target.value);
                  if (fieldErrors.targetHours) {
                    setFieldErrors((prev) => ({ ...prev, targetHours: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.targetHours)}
                aria-describedby={fieldErrors.targetHours ? 'err-hours' : undefined}
                className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              />
            </div>
            {fieldErrors.targetHours && (
              <p id="err-hours" className="font-body text-body-sm text-error">
                {fieldErrors.targetHours}
              </p>
            )}
          </div>
        </div>

        {/* Subject Color Selector */}
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-md text-on-surface">Subject color</span>
          <div className="flex items-center gap-3 flex-wrap" role="radiogroup" aria-label="Subject color">
            {SUBJECT_COLOR_OPTIONS.map((swatch) => {
              const selected = color === swatch.key;
              return (
                <label
                  key={swatch.key}
                  title={swatch.label}
                  className={`color-opt relative flex items-center justify-center w-8 h-8 rounded-full cursor-pointer transition-shadow duration-state-change focus-within:outline focus-within:outline-2 focus-within:outline-primary ${
                    selected ? 'ring-2 ring-offset-2 ring-primary' : ''
                  } ${isSubmitting ? 'opacity-60 pointer-events-none' : ''}`}
                  style={{ backgroundColor: swatch.hex }}
                >
                  <input
                    type="radio"
                    name="subjectColor"
                    value={swatch.key}
                    disabled={isSubmitting}
                    checked={selected}
                    onChange={() => setColor(swatch.key)}
                    aria-label={swatch.label}
                    className="sr-only"
                  />
                  {selected && (
                    <span
                      className="color-check material-symbols-outlined text-[16px] text-white"
                      aria-hidden="true"
                    >
                      check
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>

        {/* Description or Notes */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="subject-notes" className="font-label text-label-md text-on-surface">
              Description or notes{' '}
              <span className="font-body text-body-sm text-text-secondary">(optional)</span>
            </label>
            <span
              id="notes-count"
              className="font-body text-body-sm text-text-secondary tabular-nums"
            >
              {description.length} / {MAX_SUBJECT_NOTES_LENGTH}
            </span>
          </div>
          <textarea
            id="subject-notes"
            rows={3}
            disabled={isSubmitting}
            maxLength={MAX_SUBJECT_NOTES_LENGTH}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              if (fieldErrors.description) {
                setFieldErrors((prev) => ({ ...prev, description: undefined }));
              }
            }}
            aria-invalid={Boolean(fieldErrors.description)}
            placeholder="Instructor office hours, textbook chapters, or exam focus notes..."
            className="w-full px-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          />
          {fieldErrors.description && (
            <p className="font-body text-body-sm text-error">{fieldErrors.description}</p>
          )}
        </div>

        {/* Active Status Toggle (Visible in Edit Mode) */}
        {isEditMode && (
          <div
            id="active-status-row"
            className="p-3.5 rounded bg-background border border-border flex items-center justify-between gap-4"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-lg text-primary-navy">Active subject</span>
              <span className="font-body text-body-sm text-text-secondary">
                Include this course in weekly study plans and dashboard progress.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                id="active-toggle"
                type="checkbox"
                disabled={isSubmitting}
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="sr-only peer"
                aria-label="Active subject status"
              />
              <span className="w-10 h-6 bg-surface-subtle border border-border rounded-full peer peer-checked:bg-primary peer-checked:border-primary transition-colors duration-state-change peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-1" />
              <span className="absolute left-1 top-1 w-4 h-4 bg-surface border border-border rounded-full peer-checked:translate-x-4 peer-checked:border-transparent transition-transform duration-state-change" />
            </label>
          </div>
        )}

        {/* Save, Cancel & Edit Lifecycle Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
          {isEditMode && (onRequestArchive || onRequestDelete) && (
            <div id="edit-danger-actions" className="flex items-center gap-2">
              {onRequestArchive && (
                <button
                  id="trigger-archive-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={onRequestArchive}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded border border-border bg-surface font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {initialSubject?.archived ? 'unarchive' : 'archive'}
                  </span>
                  <span>{initialSubject?.archived ? 'Restore' : 'Archive'}</span>
                </button>
              )}
              {onRequestDelete && (
                <button
                  id="trigger-delete-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={onRequestDelete}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded border border-border bg-surface font-label text-label-md text-error hover:bg-soft-red/50 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    delete
                  </span>
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2.5 ml-auto">
            {onCancel ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onCancel}
                className="inline-flex items-center justify-center h-10 px-4 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
            ) : (
              <Link
                to={cancelTo}
                className="inline-flex items-center justify-center h-10 px-4 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
              >
                Cancel
              </Link>
            )}

            <button
              type="submit"
              id="save-subject-btn"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                check
              </span>
              <span id="save-btn-label">
                {isSubmitting
                  ? isEditMode
                    ? 'Saving...'
                    : 'Creating...'
                  : isEditMode
                    ? 'Save Changes'
                    : 'Create Subject'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
