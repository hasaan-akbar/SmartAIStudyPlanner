/**
 * Data-minimized prompt builder for AI study planning and assistant requests (FR-AI-01, SRS §13.3).
 *
 * Privacy guarantee: Explicitly allowlists ONLY academic scheduling fields
 * (subject IDs/names/difficulty/targets, task deadlines/durations/priorities, exam dates,
 * availability summary, and deterministic baseline schedule) and NEVER includes emails,
 * passwords, phone numbers, tokens, billing details, or other PII.
 */
export const promptBuilderService = {
  /**
   * Constructs a minimized study-plan context safe to forward to an external AI provider.
   */
  buildStudyPlanContext(academicData = {}) {
    return {
      horizon: {
        start_date: String(academicData.horizon?.start_date || ''),
        end_date: String(academicData.horizon?.end_date || ''),
        horizon_days: Number(academicData.horizon?.horizon_days || 14),
        timezone: String(academicData.horizon?.timezone || 'UTC'),
      },
      subjects: Array.isArray(academicData.subjects)
        ? academicData.subjects.map((s) => ({
            id: Number(s.id),
            name: String(s.name || '').slice(0, 120),
            code: s.code ? String(s.code).slice(0, 32) : null,
            difficulty: String(s.difficulty || 'medium'),
            target_minutes: Number(s.target_minutes || 0),
          }))
        : [],
      tasks: Array.isArray(academicData.tasks)
        ? academicData.tasks.map((t) => ({
            id: Number(t.id),
            subject_id: t.subject_id !== null && t.subject_id !== undefined ? Number(t.subject_id) : null,
            title: String(t.title || '').slice(0, 160),
            due_at: t.due_at ? String(t.due_at) : null,
            priority: String(t.priority || 'medium'),
            estimated_minutes: Number(t.estimated_minutes || 60),
            status: String(t.status || 'pending'),
          }))
        : [],
      exams: Array.isArray(academicData.exams)
        ? academicData.exams.map((e) => ({
            id: Number(e.id),
            subject_id: Number(e.subject_id),
            title: String(e.title || '').slice(0, 160),
            starts_at: e.starts_at ? String(e.starts_at) : null,
            importance: String(e.importance || 'medium'),
          }))
        : [],
      availability: Array.isArray(academicData.availability)
        ? academicData.availability.map((r) => ({
            weekday: Number(r.weekday),
            start_time: String(r.start_time || '').slice(0, 8),
            end_time: String(r.end_time || '').slice(0, 8),
            max_study_minutes:
              r.max_study_minutes !== null && r.max_study_minutes !== undefined
                ? Number(r.max_study_minutes)
                : null,
          }))
        : [],
      unavailable_exceptions: Array.isArray(academicData.exceptions)
        ? academicData.exceptions.map((ex) => ({
            starts_at: String(ex.starts_at || ''),
            ends_at: String(ex.ends_at || ''),
            exception_type: String(ex.exception_type || 'UNAVAILABLE'),
          }))
        : [],
      baseline_sessions: Array.isArray(academicData.baselineSessions)
        ? academicData.baselineSessions.slice(0, 60).map((s) => ({
            subject_id: s.subject_id !== null && s.subject_id !== undefined ? Number(s.subject_id) : null,
            task_id: s.task_id !== null && s.task_id !== undefined ? Number(s.task_id) : null,
            title: String(s.title || '').slice(0, 160),
            starts_at: String(s.starts_at || ''),
            ends_at: String(s.ends_at || ''),
            planned_minutes: Number(s.planned_minutes || 60),
          }))
        : [],
      unscheduled_items: Array.isArray(academicData.unscheduledItems)
        ? academicData.unscheduledItems.slice(0, 20).map((u) => ({
            id: String(u.id || ''),
            title: String(u.title || '').slice(0, 160),
            estimated_minutes: Number(u.estimated_minutes || 0),
            reason: String(u.reason || '').slice(0, 240),
          }))
        : [],
      preferences: {
        daily_study_goal_minutes: Number(academicData.preferences?.daily_study_goal_minutes ?? 180),
        preferred_session_minutes: Number(academicData.preferences?.preferred_session_minutes ?? 60),
        priority_strategy: String(academicData.preferences?.priority_strategy ?? 'balanced'),
      },
    };
  },

  /**
   * Builds a strict JSON-only prompt pair for study plan optimization & advisory enrichment.
   */
  buildStudyPlanPrompt(minimizedContext) {
    const systemInstruction = [
      'You are a strict academic study-plan optimization assistant.',
      'Return ONLY a valid JSON object with no markdown prose outside JSON.',
      'CRITICAL RULES:',
      '1. NEVER invent subject_id, task_id, or exam_id values that are not in the provided context.',
      '2. NEVER schedule sessions outside the user availability windows, inside unavailable_exceptions, in the past, or overlapping one another.',
      '3. NEVER output executable code, HTML, scripts, or SQL statements.',
      '4. Allowed top-level JSON keys: title (string), sessions (optional array), rationale_highlights (array of {label, detail}), assumptions (array of strings), warnings (array of strings), recommendations (array of {category_label, title, summary, reasoning, considerations, warnings, proposed_changes, related_items}).',
    ].join(' ');

    const userPrompt = JSON.stringify({
      instruction:
        'Review the deterministic baseline study schedule and return concise rationale highlights, refined session titles/rationales (or valid adjusted sessions strictly obeying availability and ownership), honest workload warnings, and up to 3 actionable advisory recommendations.',
      context: minimizedContext,
    });

    return {
      systemInstruction,
      userPrompt,
      context: minimizedContext,
    };
  },

  /**
   * Builds a data-minimized academic summary string for the AI Study Assistant
   * using strictly persisted academic counts and titles (zero PII/secrets).
   * @param {{ subjects?: unknown[], tasks?: unknown[], exams?: unknown[] }} academicSnapshot
   * @param {string | Record<string, unknown>} [clientSummary]
   */
  buildAssistantContextSummary(academicSnapshot = {}, clientSummary = '') {
    const lines = [];

    const subjects = Array.isArray(academicSnapshot.subjects) ? academicSnapshot.subjects : [];
    const tasks = Array.isArray(academicSnapshot.tasks) ? academicSnapshot.tasks : [];
    const exams = Array.isArray(academicSnapshot.exams) ? academicSnapshot.exams : [];

    if (subjects.length > 0) {
      const subjectNames = subjects
        .slice(0, 8)
        .map((s) => `${s.code ? `${String(s.code).slice(0, 16)} ` : ''}${String(s.name || '').slice(0, 60)} (${s.difficulty || 'medium'})`)
        .join(', ');
      lines.push(`Active Subjects (${subjects.length}): ${subjectNames}`);
    }

    if (tasks.length > 0) {
      const taskHighlights = tasks
        .slice(0, 8)
        .map((t) => {
          const due = t.due_at ? ` due ${String(t.due_at).slice(0, 10)}` : '';
          return `${String(t.title || '').slice(0, 80)} [${t.priority || 'medium'}${due}]`;
        })
        .join('; ');
      lines.push(`Open Tasks (${tasks.length}): ${taskHighlights}`);
    }

    if (exams.length > 0) {
      const examHighlights = exams
        .slice(0, 6)
        .map((e) => `${String(e.title || '').slice(0, 80)} on ${String(e.starts_at || '').slice(0, 10)} (${e.importance || 'medium'})`)
        .join('; ');
      lines.push(`Upcoming Exams (${exams.length}): ${examHighlights}`);
    }

    if (lines.length === 0 && clientSummary) {
      if (typeof clientSummary === 'string') {
        const trimmed = clientSummary.trim().slice(0, 400);
        if (trimmed) lines.push(trimmed);
      } else if (typeof clientSummary === 'object' && !Array.isArray(clientSummary)) {
        const sCount = Number(clientSummary.subjects_count);
        const tCount = Number(clientSummary.due_tasks_count);
        const eCount = Number(clientSummary.upcoming_exams_count);
        if (Number.isFinite(sCount) || Number.isFinite(tCount) || Number.isFinite(eCount)) {
          lines.push(
            `Workspace Counts: ${Number.isFinite(sCount) ? sCount : 0} subjects, ${Number.isFinite(tCount) ? tCount : 0} open tasks, ${Number.isFinite(eCount) ? eCount : 0} upcoming exams.`
          );
        }
      }
    }

    return lines.join('\n').slice(0, 1000);
  },

  /**
   * Builds a sanitized AI Study Assistant message payload (FR-AI-01, BR-11, BR-12).
   * @param {{ message: string, contextSummary?: string, history?: Array<{ role: string, content: string }> }} input
   */
  buildAssistantPrompt({ message = '', contextSummary = '', history = [] } = {}) {
    const safeHistory = Array.isArray(history)
      ? history
          .slice(-10)
          .filter((m) => m && ['user', 'assistant'].includes(String(m.role || '').toLowerCase()))
          .map((m) => ({
            role: String(m.role).toLowerCase(),
            content: String(m.content || '').trim().slice(0, 2000),
          }))
          .filter((m) => m.content.length > 0)
      : [];

    return {
      systemInstruction: [
        'You are the Smart AI Study Planner academic advisor.',
        'Provide clear, structured, actionable study planning advice formatted with plain paragraphs, numbered lists, or bullet points.',
        'Clearly treat all schedule adjustments as advisory suggestions that the learner reviews before applying.',
        'Never emit HTML tags, <script> blocks, executable code, or SQL statements.',
        'Never request or output personal credentials, passwords, tokens, or payment details.',
      ].join(' '),
      userMessage: String(message).trim().slice(0, 2000),
      contextSummary: typeof contextSummary === 'string' ? contextSummary.trim().slice(0, 1000) : '',
      history: safeHistory,
    };
  },
};

export default promptBuilderService;
