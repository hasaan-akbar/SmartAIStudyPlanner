import { FOCUS_DURATION_PRESETS } from '../validations/focusTimerUtils';

/**
 * Compact session association panel displayed on /focus before starting a session.
 * Lets students pick an upcoming scheduled session OR bind an ad-hoc focus block to a
 * persisted Subject, optional Task, title, and planned duration.
 */
export default function FocusSessionSetupBar({
  scheduledSessions,
  subjects,
  tasks,
  activeSessionRecord,
  selectedSubjectId,
  selectedTaskId,
  sessionTitle,
  plannedMinutes,
  onSelectScheduledSession,
  onSelectSubject,
  onSelectTask,
  onChangeTitle,
  onChangeDuration,
}) {
  const filteredTasks = selectedSubjectId
    ? tasks.filter((t) => !t.subjectId || String(t.subjectId) === String(selectedSubjectId))
    : tasks;

  return (
    <section
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      aria-label="Session setup and subject association"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
        <span className="font-headline text-title-sm text-primary-navy">
          Session setup &amp; association
        </span>
        {scheduledSessions.length > 0 && (
          <label className="inline-flex items-center gap-2">
            <span className="font-label text-label-md text-text-secondary">Scheduled block:</span>
            <select
              aria-label="Choose scheduled study session"
              value={activeSessionRecord?.id || ''}
              onChange={(e) => {
                const chosen =
                  scheduledSessions.find((s) => s.id === e.target.value) || null;
                onSelectScheduledSession(chosen);
              }}
              className="h-8 px-2.5 rounded border border-border bg-background font-body text-body-sm text-primary-navy focus:outline-none focus:border-primary"
            >
              <option value="">Custom focus session</option>
              {scheduledSessions.map((sess) => (
                <option key={sess.id} value={sess.id}>
                  {sess.title} ({sess.plannedMinutes}m)
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {!activeSessionRecord && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor="focus-title" className="font-label text-label-md text-primary-navy">
              Session focus topic
            </label>
            <input
              id="focus-title"
              type="text"
              maxLength={120}
              value={sessionTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="e.g., Graph Traversal Practice"
              className="h-9 px-3 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="focus-subject" className="font-label text-label-md text-primary-navy">
              Subject
            </label>
            <select
              id="focus-subject"
              value={selectedSubjectId}
              onChange={(e) => {
                onSelectSubject(e.target.value);
                onSelectTask('');
              }}
              className="h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            >
              <option value="">General study (no subject)</option>
              {subjects.map((subj) => (
                <option key={subj.id} value={subj.id}>
                  {subj.code ? `${subj.code} · ${subj.name}` : subj.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="focus-task" className="font-label text-label-md text-primary-navy">
              Linked task (optional)
            </label>
            <select
              id="focus-task"
              value={selectedTaskId}
              onChange={(e) => {
                const taskId = e.target.value;
                onSelectTask(taskId);
                const matched = tasks.find((t) => String(t.id) === taskId);
                if (matched && (!sessionTitle || sessionTitle === 'Focus Study Session')) {
                  onChangeTitle(matched.title);
                }
              }}
              className="h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            >
              <option value="">No specific task</option>
              {filteredTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="font-label text-label-md text-primary-navy">Planned duration</span>
            <div className="flex flex-wrap items-center gap-2">
              {FOCUS_DURATION_PRESETS.map((mins) => {
                const active = Number(plannedMinutes) === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeDuration(mins)}
                    className={`h-8 px-3 rounded border font-label text-label-md tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'border-primary bg-soft-teal text-primary-navy'
                        : 'border-border bg-surface text-text-secondary hover:text-primary-navy hover:bg-surface-subtle'
                    }`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
