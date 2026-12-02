import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  MAX_SUBTASKS_COUNT,
  MAX_SUBTASK_TITLE_LENGTH,
  MAX_TASK_DESCRIPTION_LENGTH,
  MAX_TASK_ESTIMATED_MINUTES,
  MAX_TASK_TITLE_LENGTH,
  MIN_TASK_ESTIMATED_MINUTES,
  TASK_PRIORITY_OPTIONS,
  combineDueDateAndTime,
  isDueDateInPast,
  splitDueDateAndTime,
  validateTaskForm,
} from '../validations/taskValidation';

/**
 * Single reusable Create / Edit Task form reproducing Stitch add_edit_task/code.html:
 * - Group 1: Task details (title, available subject selector, optional description)
 * - Group 2: Schedule & priority (due date, due time, 3-card priority radio, est. duration, status)
 * - Group 3: Optional subtasks checklist (SRS `task_subtasks`)
 */
export default function TaskForm({
  mode = 'create',
  initialTask = null,
  defaultSubjectId = '',
  subjects = [],
  existingTasks = [],
  onCancel,
  onSubmit,
  onDirtyChange = null,
  autoFocusTitle = true,
}) {
  const isEditMode = mode === 'edit' || Boolean(initialTask);
  const titleInputRef = useRef(null);
  const submittingRef = useRef(false);
  const subtaskIdSeqRef = useRef(1);

  const initialSplit = splitDueDateAndTime(initialTask?.dueAt);

  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [subjectId, setSubjectId] = useState(
    initialTask?.subjectId ?? defaultSubjectId ?? ''
  );
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [dueDate, setDueDate] = useState(initialSplit.dueDate);
  const [dueTime, setDueTime] = useState(initialSplit.dueTime);
  const [priority, setPriority] = useState(initialTask?.priority ?? 'medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    initialTask?.estimatedMinutes ? String(initialTask.estimatedMinutes) : '60'
  );
  const [status, setStatus] = useState(initialTask?.status ?? 'pending');
  const [subtasks, setSubtasks] = useState(() =>
    Array.isArray(initialTask?.subtasks) ? initialTask.subtasks : []
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (autoFocusTitle && titleInputRef.current) {
      titleInputRef.current.focus();
    }
  }, [autoFocusTitle]);

  const markDirty = () => {
    if (onDirtyChange) onDirtyChange(true);
  };

  const handleAddSubtask = () => {
    const clean = newSubtaskTitle.trim().slice(0, MAX_SUBTASK_TITLE_LENGTH);
    if (!clean) return;
    if (subtasks.length >= MAX_SUBTASKS_COUNT) {
      setFieldErrors((prev) => ({
        ...prev,
        subtasks: `A task can have at most ${MAX_SUBTASKS_COUNT} subtasks.`,
      }));
      return;
    }

    const nextId = `local-${subtaskIdSeqRef.current}`;
    subtaskIdSeqRef.current += 1;

    setSubtasks((prev) => [
      ...prev,
      { id: nextId, title: clean, isCompleted: false, sortOrder: prev.length },
    ]);
    setNewSubtaskTitle('');
    setFieldErrors((prev) => ({ ...prev, subtasks: undefined }));
    markDirty();
  };

  const handleToggleSubtask = (subtaskId) => {
    setSubtasks((prev) =>
      prev.map((st) => (st.id === subtaskId ? { ...st, isCompleted: !st.isCompleted } : st))
    );
    markDirty();
  };

  const handleRemoveSubtask = (subtaskId) => {
    setSubtasks((prev) => prev.filter((st) => st.id !== subtaskId));
    setFieldErrors((prev) => ({ ...prev, subtasks: undefined }));
    markDirty();
  };

  const combinedIso = combineDueDateAndTime(dueDate, dueTime);
  const showPastDueNotice =
    Boolean(combinedIso) && status !== 'completed' && isDueDateInPast(combinedIso);

  const completedSubtasksCount = subtasks.filter((st) => st.isCompleted).length;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    const formValues = {
      title,
      subjectId: subjectId || null,
      description,
      dueDate,
      dueTime,
      dueAt: combinedIso,
      priority,
      estimatedMinutes,
      status,
      subtasks,
    };

    const validation = validateTaskForm(formValues, {
      existingTasks,
      excludeId: initialTask?.id ?? null,
      requireDueDate: true,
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
      if (onDirtyChange) onDirtyChange(false);
    } catch (err) {
      if (err?.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      }
      setSubmitError({
        code: err?.code || 'TASK_SAVE_FAILED',
        title: err?.title || 'Could not save task',
        message:
          err?.message ||
          'The backend could not save this task right now. Your inputs have been preserved.',
        requestId: err?.requestId || null,
      });
    } finally {
      submittingRef.current = false;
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

      <form id="task-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
        {/* Group 1: Task Details */}
        <fieldset className="flex flex-col gap-4">
          <legend className="font-headline text-title-sm text-primary-navy pb-1">
            Task details
          </legend>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-title" className="font-label text-label-md text-on-surface">
              Task title <span className="text-error" aria-hidden="true">*</span>
            </label>
            <input
              ref={titleInputRef}
              id="task-title"
              type="text"
              required
              aria-required="true"
              disabled={isSubmitting}
              maxLength={MAX_TASK_TITLE_LENGTH}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                markDirty();
                if (fieldErrors.title) {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.title)}
              aria-describedby={fieldErrors.title ? 'err-title' : undefined}
              placeholder="e.g., Implement Dijkstra's Shortest Path"
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {fieldErrors.title && (
              <p id="err-title" className="font-body text-body-sm text-error">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-subject" className="font-label text-label-md text-on-surface">
              Subject
            </label>
            <select
              id="task-subject"
              disabled={isSubmitting}
              value={subjectId}
              onChange={(event) => {
                setSubjectId(event.target.value);
                markDirty();
              }}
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
            <div className="flex items-center justify-between">
              <label htmlFor="task-desc" className="font-label text-label-md text-on-surface">
                Description{' '}
                <span className="font-body text-body-sm text-text-secondary">(optional)</span>
              </label>
              <span className="font-body text-body-sm text-text-secondary tabular-nums">
                {description.length} / {MAX_TASK_DESCRIPTION_LENGTH}
              </span>
            </div>
            <textarea
              id="task-desc"
              rows={3}
              disabled={isSubmitting}
              maxLength={MAX_TASK_DESCRIPTION_LENGTH}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                markDirty();
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.description)}
              placeholder="Add assignment instructions, reading chapters, or submission notes..."
              className="w-full px-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {fieldErrors.description && (
              <p className="font-body text-body-sm text-error">{fieldErrors.description}</p>
            )}
          </div>
        </fieldset>

        {/* Group 2: Schedule, Priority & Status */}
        <fieldset className="flex flex-col gap-4 pt-5 border-t border-border">
          <legend className="font-headline text-title-sm text-primary-navy pb-1">
            Schedule &amp; priority
          </legend>

          {/* Due Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-date" className="font-label text-label-md text-on-surface">
                Due date <span className="text-error" aria-hidden="true">*</span>
              </label>
              <input
                id="task-date"
                type="date"
                required
                disabled={isSubmitting}
                value={dueDate}
                onChange={(event) => {
                  setDueDate(event.target.value);
                  markDirty();
                  if (fieldErrors.dueDate || fieldErrors.dueAt) {
                    setFieldErrors((prev) => ({ ...prev, dueDate: undefined, dueAt: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.dueDate || fieldErrors.dueAt)}
                aria-describedby={fieldErrors.dueDate || fieldErrors.dueAt ? 'err-date' : undefined}
                className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              />
              {(fieldErrors.dueDate || fieldErrors.dueAt) && (
                <p id="err-date" className="font-body text-body-sm text-error">
                  {fieldErrors.dueDate || fieldErrors.dueAt}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-time" className="font-label text-label-md text-on-surface">
                Due time
              </label>
              <input
                id="task-time"
                type="time"
                disabled={isSubmitting}
                value={dueTime}
                onChange={(event) => {
                  setDueTime(event.target.value);
                  markDirty();
                }}
                className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              />
            </div>
          </div>

          {showPastDueNotice && (
            <p className="rounded bg-soft-amber/70 px-3 py-2 font-body text-body-sm text-on-soft-amber">
              This deadline is in the past. Saving will record the task and flag it as overdue in
              your backlog (SRS BR-03).
            </p>
          )}

          {/* Priority & Estimated Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-7 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Priority</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Task priority">
                {TASK_PRIORITY_OPTIONS.map((option) => {
                  const selected = priority === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`prio-opt min-w-0 flex items-center justify-center h-10 px-2 rounded border cursor-pointer transition-colors duration-state-change focus-within:ring-2 focus-within:ring-primary ${
                        selected
                          ? 'border-primary bg-soft-teal/40'
                          : 'border-border bg-surface hover:border-primary'
                      } ${isSubmitting ? 'opacity-60 pointer-events-none' : ''}`}
                    >
                      <input
                        type="radio"
                        name="priority"
                        value={option.value}
                        disabled={isSubmitting}
                        checked={selected}
                        onChange={() => {
                          setPriority(option.value);
                          markDirty();
                        }}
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
              <label htmlFor="task-duration" className="font-label text-label-md text-on-surface">
                Est. duration (mins) <span className="text-error" aria-hidden="true">*</span>
              </label>
              <input
                id="task-duration"
                type="number"
                disabled={isSubmitting}
                min={MIN_TASK_ESTIMATED_MINUTES}
                max={MAX_TASK_ESTIMATED_MINUTES}
                step="15"
                value={estimatedMinutes}
                onChange={(event) => {
                  setEstimatedMinutes(event.target.value);
                  markDirty();
                  if (fieldErrors.estimatedMinutes) {
                    setFieldErrors((prev) => ({ ...prev, estimatedMinutes: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.estimatedMinutes)}
                aria-describedby={fieldErrors.estimatedMinutes ? 'err-duration' : undefined}
                className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
              />
              {fieldErrors.estimatedMinutes && (
                <p id="err-duration" className="font-body text-body-sm text-error">
                  {fieldErrors.estimatedMinutes}
                </p>
              )}
            </div>
          </div>

          {/* Status */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-status" className="font-label text-label-md text-on-surface">
              Status
            </label>
            <select
              id="task-status"
              disabled={isSubmitting}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                markDirty();
              }}
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            >
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </fieldset>

        {/* Group 3: Optional Subtasks */}
        <fieldset className="flex flex-col gap-3 pt-5 border-t border-border">
          <div className="flex items-center justify-between gap-2">
            <legend className="font-headline text-title-sm text-primary-navy">
              Subtasks <span className="font-body text-body-sm text-text-secondary">(optional)</span>
            </legend>
            <span
              id="subtask-count"
              className="font-body text-body-sm text-text-secondary tabular-nums"
            >
              {completedSubtasksCount} / {subtasks.length} completed
            </span>
          </div>

          {subtasks.length > 0 && (
            <ul id="subtasks-list" className="flex flex-col gap-2">
              {subtasks.map((st) => (
                <li
                  key={st.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded border border-border bg-background/50"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      disabled={isSubmitting}
                      checked={st.isCompleted}
                      onChange={() => handleToggleSubtask(st.id)}
                      className="rounded border-border text-primary focus:ring-primary cursor-pointer"
                    />
                    <span
                      className={`font-body text-body-sm truncate ${
                        st.isCompleted ? 'line-through text-text-secondary' : 'text-primary-navy'
                      }`}
                    >
                      {st.title}
                    </span>
                  </label>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleRemoveSubtask(st.id)}
                    aria-label={`Remove subtask ${st.title}`}
                    className="p-1 rounded text-text-secondary hover:text-error cursor-pointer disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-2">
            <label htmlFor="new-subtask-input" className="sr-only">
              Add a subtask
            </label>
            <input
              id="new-subtask-input"
              type="text"
              disabled={isSubmitting}
              maxLength={MAX_SUBTASK_TITLE_LENGTH}
              value={newSubtaskTitle}
              onChange={(event) => setNewSubtaskTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Add a subtask step..."
              className="flex-1 h-9 px-3 rounded border border-border bg-background font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            <button
              id="add-subtask-btn"
              type="button"
              disabled={isSubmitting || !newSubtaskTitle.trim()}
              onClick={handleAddSubtask}
              className="inline-flex items-center gap-1 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
              <span>Add</span>
            </button>
          </div>
          {fieldErrors.subtasks && (
            <p className="font-body text-body-sm text-error">{fieldErrors.subtasks}</p>
          )}
        </fieldset>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <button
            id="cancel-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="inline-flex items-center justify-center h-10 px-4 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            id="save-task-btn"
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check
            </span>
            <span>
              {isSubmitting
                ? isEditMode
                  ? 'Saving...'
                  : 'Creating...'
                : isEditMode
                  ? 'Save Task'
                  : 'Save Task'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
