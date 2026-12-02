import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';

function formatShortDateTime(rawDate) {
  if (!rawDate) return '';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return String(rawDate);
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(parsed);
  } catch {
    return String(rawDate);
  }
}

function getTaskBadge(task) {
  if (task.isCompleted) {
    return { label: 'Completed', className: 'bg-soft-green text-on-soft-green' };
  }
  if (task.isOverdue) {
    return { label: 'Overdue', className: 'bg-soft-red text-on-soft-red' };
  }
  if (task.status === 'in_progress') {
    return { label: 'In Progress', className: 'bg-soft-teal text-primary-navy' };
  }
  if (task.priority === 'high') {
    return { label: 'Pending', className: 'bg-soft-amber text-on-soft-amber' };
  }
  return { label: 'Pending', className: 'bg-surface-subtle text-text-secondary' };
}

export function SubjectTasksPanel({
  subjectId,
  tasks,
  taskBusyId,
  taskActionError,
  onClearError,
  onToggleTask,
}) {
  const completedCount = tasks.filter((t) => t.isCompleted).length;
  const pendingCount = tasks.length - completedCount;

  return (
    <section
      id="panel-tasks"
      className="bg-surface border border-border rounded-md overflow-hidden"
      aria-labelledby="subj-tasks-heading"
    >
      <header className="px-5 py-4 border-b border-border flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 id="subj-tasks-heading" className="font-headline text-title-md text-primary-navy">
            Tasks &amp; assignments
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
            {pendingCount} pending · {completedCount} done
          </span>
        </div>

        <Link
          to={`${WORKSPACE_ROUTES.TASKS_NEW}?subjectId=${encodeURIComponent(subjectId)}`}
          className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            add
          </span>
          <span>Add task</span>
        </Link>
      </header>

      {taskActionError && (
        <div
          role="alert"
          className="px-5 py-2.5 bg-soft-red/70 border-b border-error/25 text-on-soft-red flex items-center justify-between gap-2 font-body text-body-sm"
        >
          <span>{taskActionError}</span>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Dismiss task error"
            className="p-0.5 rounded hover:bg-primary-navy/10 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="px-5 py-8 text-center flex flex-col items-center gap-2">
          <p className="font-body text-body-sm text-text-secondary">
            No tasks or assignments are linked to this subject yet.
          </p>
          <Link
            to={`${WORKSPACE_ROUTES.TASKS_NEW}?subjectId=${encodeURIComponent(subjectId)}`}
            className="font-label text-label-md text-primary hover:underline"
          >
            Create your first task
          </Link>
        </div>
      ) : (
        <ul id="subject-tasks-list" className="divide-y divide-border">
          {tasks.map((task) => {
            const isBusy = taskBusyId === task.id;
            const badge = getTaskBadge(task);
            const subtitle = task.isCompleted
              ? task.completedLabel ||
                (task.completedAt ? `Completed ${formatShortDateTime(task.completedAt)}` : 'Completed')
              : task.dueLabel ||
                (task.dueAt ? `Due ${formatShortDateTime(task.dueAt)}` : 'No due date');

            return (
              <li
                key={task.id}
                className={`px-5 py-3.5 flex items-center justify-between gap-3 ${
                  task.isCompleted ? 'bg-background/40' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={task.isCompleted}
                    disabled={isBusy}
                    onChange={() => onToggleTask(task)}
                    aria-label={`Mark "${task.title}" as ${task.isCompleted ? 'pending' : 'completed'}`}
                    className="task-check mt-0.5 rounded border-border text-primary focus:ring-primary cursor-pointer disabled:opacity-50"
                  />
                  <div className="flex flex-col min-w-0">
                    <Link
                      to={`${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}`}
                      className={`task-title font-body text-body-md truncate hover:underline ${
                        task.isCompleted
                          ? 'text-text-secondary line-through'
                          : 'text-primary-navy hover:text-primary'
                      }`}
                    >
                      {task.title}
                    </Link>
                    <span className="font-body text-body-sm text-text-secondary tabular-nums">
                      {subtitle}
                    </span>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-md shrink-0 ${badge.className}`}
                >
                  {badge.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function SubjectTopicsPanel({ subject, topics }) {
  const totalCount = topics.length || subject.topicsTotal || 0;
  const doneCount =
    topics.length > 0
      ? topics.filter((t) => t.status === 'completed').length
      : subject.topicsDone || 0;
  const percent =
    totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0;

  const getTopicBadge = (status) => {
    if (status === 'completed') {
      return { label: 'Completed', className: 'bg-soft-green text-on-soft-green' };
    }
    if (status === 'in_progress') {
      return { label: 'In progress', className: 'bg-soft-amber text-on-soft-amber' };
    }
    return { label: 'Not started', className: 'bg-surface-subtle text-text-secondary' };
  };

  return (
    <section
      id="panel-topics"
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      aria-labelledby="topics-heading"
    >
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-border flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 id="topics-heading" className="font-headline text-title-md text-primary-navy">
            Topics breakdown
          </h2>
          {totalCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
              {doneCount} / {totalCount} completed ({percent}%)
            </span>
          )}
        </div>
        <span className="font-body text-body-sm text-text-secondary">
          {totalCount > 0 ? 'Syllabus tracking enabled' : 'No syllabus topics yet'}
        </span>
      </header>

      {totalCount > 0 ? (
        <>
          <div
            className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Course topic completion"
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${percent}%`, backgroundColor: subject.colorHex }}
            />
          </div>

          {topics.length > 0 ? (
            <ul className="divide-y divide-border">
              {topics.map((topic, index) => {
                const badge = getTopicBadge(topic.status);
                return (
                  <li key={topic.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="font-body text-body-md text-primary-navy">
                      {index + 1}. {topic.title}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-md shrink-0 ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="font-body text-body-sm text-text-secondary">
              Topic items have not been itemized yet.
            </p>
          )}
        </>
      ) : (
        <p className="font-body text-body-sm text-text-secondary py-2">
          Add syllabus topics to track mastery progress across chapters and exam units.
        </p>
      )}
    </section>
  );
}

export function SubjectExamsPanel({ subjectId, exams }) {
  const getCountdownBadge = (days) => {
    if (days === null || days === undefined) {
      return { label: 'Scheduled', className: 'bg-surface-subtle text-text-secondary' };
    }
    if (days < 0) return { label: 'Completed', className: 'bg-surface-subtle text-text-secondary' };
    if (days === 0) return { label: 'Today', className: 'bg-soft-red text-on-soft-red' };
    if (days === 1) return { label: '1 day', className: 'bg-soft-red text-on-soft-red' };
    if (days <= 7) return { label: `${days} days`, className: 'bg-soft-red text-on-soft-red' };
    if (days <= 21) return { label: `${days} days`, className: 'bg-soft-amber text-on-soft-amber' };
    return { label: `${days} days`, className: 'bg-surface-subtle text-text-secondary' };
  };

  return (
    <section
      id="panel-exams"
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3"
      aria-labelledby="subj-exams-heading"
    >
      <header className="flex items-center justify-between gap-2 pb-2 border-b border-border">
        <h2 id="subj-exams-heading" className="font-headline text-title-md text-primary-navy">
          Related examinations
        </h2>
        <Link
          to={`${WORKSPACE_ROUTES.EXAMS_NEW}?subjectId=${encodeURIComponent(subjectId)}`}
          className="font-label text-label-md text-primary hover:underline"
        >
          Add exam
        </Link>
      </header>

      {exams.length === 0 ? (
        <p className="font-body text-body-sm text-text-secondary py-3">
          No examinations scheduled for this subject yet.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {exams.map((exam) => {
            const badge = getCountdownBadge(exam.daysRemaining);
            const metaParts = [];
            if (exam.dateLabel) metaParts.push(exam.dateLabel);
            else if (exam.startsAt) metaParts.push(formatShortDateTime(exam.startsAt));
            if (exam.timeWindow) metaParts.push(exam.timeWindow);
            if (exam.location) metaParts.push(exam.location);

            return (
              <li key={exam.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  <Link
                    to={`${WORKSPACE_ROUTES.EXAMS}/${encodeURIComponent(exam.id)}`}
                    className="font-headline text-title-sm text-primary-navy hover:text-primary hover:underline truncate"
                  >
                    {exam.title}
                  </Link>
                  <span className="font-body text-body-sm text-text-secondary tabular-nums truncate">
                    {metaParts.join(' · ') || 'Date TBD'}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-md shrink-0 tabular-nums ${badge.className}`}
                >
                  {badge.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function SubjectStudyHistoryCard({ studyHistory, targetHours }) {
  const weeks = studyHistory?.weeks ?? [];
  const effectiveTarget = studyHistory?.targetHours || targetHours || 1;
  const maxHours = Math.max(
    effectiveTarget * 1.15,
    ...weeks.map((w) => Number(w.hours || 0)),
    1
  );
  const targetLineBottomPct = Math.min(92, Math.max(10, Math.round((effectiveTarget / maxHours) * 100)));

  return (
    <section
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      aria-labelledby="history-heading"
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="history-heading" className="font-headline text-title-md text-primary-navy">
            Study time history
          </h2>
          <span className="font-body text-body-sm text-text-secondary tabular-nums">
            {studyHistory?.rangeLabel
              ? `${studyHistory.rangeLabel} · ${studyHistory.totalHours.toFixed(1)}h total`
              : `${(studyHistory?.totalHours ?? 0).toFixed(1)}h logged`}
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-md tabular-nums shrink-0">
          {Number(effectiveTarget).toFixed(1)}h target
        </span>
      </header>

      {weeks.length === 0 ? (
        <p className="font-body text-body-sm text-text-secondary py-4 text-center">
          Complete study sessions for this subject to build your weekly history chart.
        </p>
      ) : (
        <div className="pt-2">
          <div className="relative h-32 flex items-end justify-between gap-3 border-b border-border pb-2 px-2">
            <div
              className="absolute inset-x-0 border-t border-dashed border-primary/50 pointer-events-none"
              style={{ bottom: `${targetLineBottomPct}%` }}
              aria-hidden="true"
            />
            {weeks.map((week) => {
              const barPct = Math.max(6, Math.min(100, Math.round((week.hours / maxHours) * 100)));
              return (
                <div
                  key={week.key}
                  className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                >
                  <span
                    className={`font-label text-label-md tabular-nums ${
                      week.isCurrent ? 'text-primary-navy' : 'text-text-secondary'
                    }`}
                  >
                    {week.hours.toFixed(1)}h
                  </span>
                  <div
                    className={`w-full max-w-[36px] rounded-t ${
                      week.isCurrent ? 'bg-primary-navy' : 'bg-primary'
                    }`}
                    style={{ height: `${barPct}%` }}
                    aria-label={`${week.label}: ${week.hours.toFixed(1)} hours`}
                  />
                </div>
              );
            })}
          </div>
          <div
            className="grid gap-3 pt-1.5 text-center font-label text-label-md text-text-secondary"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
          >
            {weeks.map((week) => (
              <span key={week.key} className={week.isCurrent ? 'text-primary-navy' : ''}>
                {week.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function SubjectSessionsPanel({ subjectId, sessions, totalSessionsCount }) {
  return (
    <section
      id="panel-sessions"
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3"
      aria-labelledby="subj-sessions-heading"
    >
      <header className="flex items-center justify-between gap-2 pb-2 border-b border-border">
        <h2 id="subj-sessions-heading" className="font-headline text-title-md text-primary-navy">
          Recent study sessions
        </h2>
        <Link
          to={`${WORKSPACE_ROUTES.PLANNER}?subjectId=${encodeURIComponent(subjectId)}`}
          className="font-label text-label-md text-primary hover:underline tabular-nums"
        >
          View all ({totalSessionsCount})
        </Link>
      </header>

      {sessions.length === 0 ? (
        <p className="font-body text-body-sm text-text-secondary py-3">
          No study sessions have been logged for this subject yet.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {sessions.map((session) => (
            <li key={session.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex flex-col min-w-0">
                <Link
                  to={`/sessions/${encodeURIComponent(session.id)}/focus`}
                  className="font-body text-body-md text-primary-navy hover:text-primary hover:underline truncate"
                >
                  {session.title}
                </Link>
                <span className="font-body text-body-sm text-text-secondary tabular-nums">
                  {session.scheduleLabel || formatShortDateTime(session.startsAt) || 'Scheduled'}
                </span>
              </div>
              <span className="font-label text-label-md text-primary-navy tabular-nums shrink-0">
                {session.durationLabel}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
