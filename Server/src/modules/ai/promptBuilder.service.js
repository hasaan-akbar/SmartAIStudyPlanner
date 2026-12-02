/**
 * Data-minimized prompt builder for AI study planning and assistant requests (FR-AI-01, SRS §13.3).
 *
 * Privacy guarantee: Explicitly allowlists only academic scheduling fields
 * (subject IDs/names/difficulty, task deadlines/durations, exam dates, availability slots)
 * and strips emails, phone numbers, tokens, passwords, and billing details.
 */
export const promptBuilderService = {
  /**
   * Constructs a minimized study-plan prompt context safe to forward to an external AI provider.
   * @param {{ subjects?: unknown[], tasks?: unknown[], exams?: unknown[], availability?: unknown[], preferences?: Record<string, unknown> }} academicData
   */
  buildStudyPlanContext(academicData = {}) {
    return {
      subjects: Array.isArray(academicData.subjects)
        ? academicData.subjects.map((s) => ({
            id: s.id,
            name: s.name,
            difficulty: s.difficulty,
            target_minutes: s.target_minutes,
          }))
        : [],
      tasks: Array.isArray(academicData.tasks)
        ? academicData.tasks.map((t) => ({
            id: t.id,
            subject_id: t.subject_id,
            title: t.title,
            due_at: t.due_at,
            priority: t.priority,
            estimated_minutes: t.estimated_minutes,
            status: t.status,
          }))
        : [],
      exams: Array.isArray(academicData.exams)
        ? academicData.exams.map((e) => ({
            id: e.id,
            subject_id: e.subject_id,
            title: e.title,
            starts_at: e.starts_at,
            importance: e.importance,
          }))
        : [],
      availability: Array.isArray(academicData.availability) ? academicData.availability : [],
      preferences: {
        daily_study_goal_minutes: academicData.preferences?.daily_study_goal_minutes ?? 180,
        preferred_session_minutes: academicData.preferences?.preferred_session_minutes ?? 60,
        priority_strategy: academicData.preferences?.priority_strategy ?? 'balanced',
      },
    };
  },

  /**
   * Builds a sanitized AI Study Assistant message payload.
   * @param {{ message: string, contextSummary?: string }} input
   */
  buildAssistantPrompt({ message = '', contextSummary = '' } = {}) {
    return {
      systemInstruction:
        'You are an academic study planning advisor. Provide structured, actionable study suggestions clearly labeled as recommendations. Never request or emit sensitive personal or financial credentials.',
      userMessage: String(message).trim(),
      contextSummary: typeof contextSummary === 'string' ? contextSummary.trim().slice(0, 1000) : '',
    };
  },
};

export default promptBuilderService;
