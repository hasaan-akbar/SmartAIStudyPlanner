import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  EXAM_IMPORTANCE_OPTIONS,
  MAX_EXAM_LOCATION_LENGTH,
  MAX_EXAM_NOTES_LENGTH,
  MAX_EXAM_TITLE_LENGTH,
  MAX_SYLLABUS_TOPICS,
  MAX_SYLLABUS_TOPIC_LENGTH,
  combineExamDateAndTime,
  formatExamShortDate,
  isExamDateInPast,
  normalizeExamImportance,
  splitExamDateAndTime,
  validateExamForm,
} from '../validations/examValidation';

/**
 * Single reusable Create / Edit Examination form reproducing Stitch add_edit_exam/code.html:
 * - Group 1: Examination details (title, available subject selector, 3-card importance radio)
 * - Group 2: Date, time & location (strict date + time inputs, non-blocking past-date banner, optional location)
 * - Group 3: Syllabus topics chips & additional notes
 */
export default function ExamForm({
  mode = 'create',
  initialExam = null,
  defaultSubjectId = '',
  subjects = [],
  existingExams = [],
  cancelTo = WORKSPACE_ROUTES.EXAMS,
  onCancel = null,
  onSubmit,
  autoFocusTitle = true,
}) {
  const isEditMode = mode === 'edit' || Boolean(initialExam);
  const titleInputRef = useRef(null);
  const submittingRef = useRef(false);

  const initialSplit = splitExamDateAndTime(initialExam?.startsAt);

  const [title, setTitle] = useState(initialExam?.title ?? '');
  const [subjectId, setSubjectId] = useState(
    initialExam?.subjectId ?? defaultSubjectId ?? ''
  );
  const [importance, setImportance] = useState(
    normalizeExamImportance(initialExam?.importance ?? 'Midterm · High')
  );
  const [examDate, setExamDate] = useState(initialSplit.examDate);
  const [examTime, setExamTime] = useState(initialSplit.examTime);
  const [location, setLocation] = useState(initialExam?.location ?? '');
  const [syllabusTopics, setSyllabusTopics] = useState(() =>
    Array.isArray(initialExam?.syllabusTopics) ? initialExam.syllabusTopics : []
  );
  const [newTopic, setNewTopic] = useState('');
  const [notes, setNotes] = useState(initialExam?.notes ?? '');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (autoFocusTitle && titleInputRef.current) {
      titleInputRef.current.focus();
    }
  }, [autoFocusTitle]);

  const handleAddTopic = () => {
    const clean = newTopic.trim().slice(0, MAX_SYLLABUS_TOPIC_LENGTH);
    if (!clean) return;
    if (syllabusTopics.length >= MAX_SYLLABUS_TOPICS) {
      setFieldErrors((prev) => ({
        ...prev,
        syllabusTopics: `You can attach at most ${MAX_SYLLABUS_TOPICS} syllabus topics.`,
      }));
      return;
    }
    const alreadyExists = syllabusTopics.some(
      (existing) => existing.toLowerCase() === clean.toLowerCase()
    );
    if (alreadyExists) {
      setNewTopic('');
      return;
    }
    setSyllabusTopics((prev) => [...prev, clean]);
    setNewTopic('');
    setFieldErrors((prev) => ({ ...prev, syllabusTopics: undefined }));
  };

  const handleRemoveTopic = (topicToRemove) => {
    setSyllabusTopics((prev) => prev.filter((item) => item !== topicToRemove));
    setFieldErrors((prev) => ({ ...prev, syllabusTopics: undefined }));
  };

  const showPastDateWarning = Boolean(examDate) && isExamDateInPast(examDate);
  const todayLabel = formatExamShortDate(new Date().toISOString());

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    const formValues = {
      title,
      subjectId: subjectId || null,
      importance,
      examDate,
      examTime,
      startsAt: combineExamDateAndTime(examDate, examTime),
      location,
      syllabusTopics,
      notes,
    };

    const validation = validateExamForm(formValues, {
      existingExams,
      excludeId: initialExam?.id ?? null,
    });

    if (!validation.isValid) {
      setFieldErrors(validation.errors);
      setSubmitError(null);
      return;
    }

    submittingRef.current = true;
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
        title: err?.title || 'Could not save examination',
        message:
          err?.message ||
          'The backend could not save this examination right now. Your inputs have been preserved.',
        requestId: err?.requestId || null,
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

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
          </div>
        </div>
      )}

      <form id="exam-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
        {/* Group 1: Examination Details */}
        <fieldset className="flex flex-col gap-4">
          <legend className="font-headline text-title-sm text-primary-navy pb-1">
            Examination details
          </legend>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="exam-title" className="font-label text-label-md text-on-surface">
              Exam title <span className="text-error" aria-hidden="true">*</span>
            </label>
            <input
              ref={titleInputRef}
              id="exam-title"
              type="text"
              required
              aria-required="true"
              disabled={isSubmitting}
              maxLength={MAX_EXAM_TITLE_LENGTH}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'err-title' : undefined}
              placeholder="e.g., Midterm Exam 1 or Final Examination"
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {fieldErrors.title && (
              <p id="err-title" className="font-body text-body-sm text-error">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="exam-subject" className="font-label text-label-md text-on-surface">
                Subject
              </label>
              <select
                id="exam-subject"
                disabled={isSubmitting}
                value={subjectId}
                onChange={(event) => setSubjectId(event.target.value)}
                className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              >
                <option value="">General (no linked subject)</option>
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.code ? `${subj.code} · ${subj.name}` : subj.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Importance level</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Importance level">
                {EXAM_IMPORTANCE_OPTIONS.map((option) => {
                  const selected = importance === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`imp-opt min-w-0 flex items-center justify-center h-10 px-2 rounded border cursor-pointer transition-colors duration-state-change focus-within:ring-2 focus-within:ring-primary ${
                        selected
                          ? 'border-primary bg-soft-teal/40'
                          : 'border-border bg-surface hover:border-primary'
                      } ${isSubmitting ? 'opacity-60 pointer-events-none' : ''}`}
                    >
                      <input
                        type="radio"
                        name="importance"
                        value={option.value}
                        disabled={isSubmitting}
                        checked={selected}
                        onChange={() => setImportance(option.value)}
                        className="sr-only"
                      />
                      <span
                        className={`font-label text-label-md truncate ${
                          selected ? 'text-primary-navy' : 'text-on-surface'
                        }`}
                      >
                        {option.shortLabel}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </fieldset>

        {/* Group 2: Date, Time & Location */}
        <fieldset className="flex flex-col gap-4 pt-5 border-t border-border">
          <legend className="font-headline text-title-sm text-primary-navy pb-1">
            Date, time &amp; location
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="exam-date" className="font-label text-label-md text-on-surface">
                Examination date <span className="text-error" aria-hidden="true">*</span>
              </label>
              <input
                id="exam-date"
                type="date"
                required
                disabled={isSubmitting}
                min="2000-01-01"
                max="2100-12-31"
                value={examDate}
                onChange={(event) => {
                  setExamDate(event.target.value);
                  if (fieldErrors.examDate || fieldErrors.startsAt) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      examDate: undefined,
                      startsAt: undefined,
                    }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.examDate || fieldErrors.startsAt)}
                aria-describedby={fieldErrors.examDate || fieldErrors.startsAt ? 'err-date' : undefined}
                className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              />
              {(fieldErrors.examDate || fieldErrors.startsAt) && (
                <p id="err-date" className="font-body text-body-sm text-error">
                  {fieldErrors.examDate || fieldErrors.startsAt}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="exam-time" className="font-label text-label-md text-on-surface">
                Start time
              </label>
              <input
                id="exam-time"
                type="time"
                disabled={isSubmitting}
                value={examTime}
                onChange={(event) => {
                  setExamTime(event.target.value);
                  if (fieldErrors.examDate) {
                    setFieldErrors((prev) => ({ ...prev, examDate: undefined }));
                  }
                }}
                className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              />
            </div>
          </div>

          {/* Non-blocking Past-Date Warning (Supports backlog records) */}
          {showPastDateWarning && (
            <div
              id="past-date-warning"
              className="p-3.5 rounded bg-soft-amber text-on-soft-amber flex items-start gap-2.5"
              role="status"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
                history
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md">Past examination date selected</span>
                <span className="font-body text-body-sm">
                  This date is before today ({todayLabel}). You can still save it as a completed or
                  backlog academic record.
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="exam-location" className="font-label text-label-md text-on-surface">
              Location <span className="font-body text-body-sm text-text-secondary">(optional)</span>
            </label>
            <input
              id="exam-location"
              type="text"
              disabled={isSubmitting}
              maxLength={MAX_EXAM_LOCATION_LENGTH}
              value={location}
              onChange={(event) => {
                setLocation(event.target.value);
                if (fieldErrors.location) {
                  setFieldErrors((prev) => ({ ...prev, location: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.location)}
              placeholder="e.g., Hall B or Online (Proctored)"
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {fieldErrors.location && (
              <p className="font-body text-body-sm text-error">{fieldErrors.location}</p>
            )}
          </div>
        </fieldset>

        {/* Group 3: Syllabus Topics & Additional Notes */}
        <fieldset className="flex flex-col gap-4 pt-5 border-t border-border">
          <legend className="font-headline text-title-sm text-primary-navy pb-1">
            Syllabus topics &amp; notes
          </legend>

          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-on-surface">
              Covered syllabus topics
            </span>

            <div id="topics-chips" className="flex flex-wrap gap-2">
              {syllabusTopics.length === 0 ? (
                <span className="font-body text-body-sm text-text-secondary">
                  No syllabus topics added yet.
                </span>
              ) : (
                syllabusTopics.map((topic) => (
                  <span
                    key={topic}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-md"
                  >
                    <span>{topic}</span>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleRemoveTopic(topic)}
                      aria-label={`Remove ${topic}`}
                      className="hover:text-error cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </span>
                ))
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <label htmlFor="new-topic-input" className="sr-only">
                Add syllabus topic
              </label>
              <input
                id="new-topic-input"
                type="text"
                disabled={isSubmitting}
                maxLength={MAX_SYLLABUS_TOPIC_LENGTH}
                value={newTopic}
                onChange={(event) => setNewTopic(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleAddTopic();
                  }
                }}
                placeholder="Add a syllabus topic (e.g., Dijkstra's Algorithm)..."
                className="flex-1 h-9 px-3 rounded border border-border bg-background font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              />
              <button
                id="add-topic-btn"
                type="button"
                disabled={isSubmitting || !newTopic.trim()}
                onClick={handleAddTopic}
                className="inline-flex items-center gap-1 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add
                </span>
                <span>Add</span>
              </button>
            </div>
            {fieldErrors.syllabusTopics && (
              <p className="font-body text-body-sm text-error">{fieldErrors.syllabusTopics}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="exam-notes" className="font-label text-label-md text-on-surface">
                Additional notes{' '}
                <span className="font-body text-body-sm text-text-secondary">(optional)</span>
              </label>
              <span className="font-body text-body-sm text-text-secondary tabular-nums">
                {notes.length} / {MAX_EXAM_NOTES_LENGTH}
              </span>
            </div>
            <textarea
              id="exam-notes"
              rows={3}
              disabled={isSubmitting}
              maxLength={MAX_EXAM_NOTES_LENGTH}
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
                if (fieldErrors.notes) setFieldErrors((prev) => ({ ...prev, notes: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.notes)}
              placeholder="Allowed formula sheets, calculator rules, or exam format details..."
              className="w-full px-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {fieldErrors.notes && (
              <p className="font-body text-body-sm text-error">{fieldErrors.notes}</p>
            )}
          </div>
        </fieldset>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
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
            id="save-exam-btn"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check
            </span>
            <span>{isSubmitting ? (isEditMode ? 'Saving...' : 'Creating...') : 'Save Exam'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
