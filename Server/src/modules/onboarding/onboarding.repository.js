import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

/**
 * Helper running a parameterized query against either an active transaction connection
 * or the shared MySQL pool.
 * @param {string} sql
 * @param {unknown[]} params
 * @param {import('mysql2/promise').PoolConnection | null} [connection]
 */
function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Data-access layer for Module 02 — User Onboarding (`user_profiles`, `users`,
 * initial `subjects`, and `availability_rules`).
 *
 * Security & Integrity Guarantees:
 * - 100% parameterized SQL (`?` placeholders).
 * - Every read and write is strictly scoped to the authenticated `userId`.
 * - Supports optional transactional `connection` for atomic multi-step writes.
 */
export const onboardingRepository = {
  async findUserAndProfile(userId, connection = null) {
    const sql = `
      SELECT u.id AS user_id,
             u.name,
             u.email,
             u.role,
             u.account_status,
             u.timezone,
             p.user_id AS profile_user_id,
             p.avatar_url,
             p.education_level,
             p.institution,
             p.program,
             p.semester,
             p.academic_period,
             p.daily_study_goal_minutes,
             p.weekly_study_goal_hours,
             p.preferred_session_minutes,
             p.break_duration_minutes,
             p.break_reminders_enabled,
             p.default_horizon_days,
             p.scheduling_priority,
             p.notification_preferences_json,
             p.onboarding_started_at,
             p.onboarding_skipped_at,
             p.onboarding_current_step,
             p.onboarding_completed_steps_json,
             p.onboarding_completed_at,
             p.created_at AS profile_created_at,
             p.updated_at AS profile_updated_at
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findActiveSubjectsByUserId(userId, connection = null) {
    const sql = `
      SELECT id, user_id, name, code, difficulty, target_minutes, color, description, status, created_at, updated_at
      FROM subjects
      WHERE user_id = ? AND status = 'active'
      ORDER BY id ASC
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findAvailabilityRulesByUserId(userId, connection = null) {
    const sql = `
      SELECT id, user_id, weekday, start_time, end_time, max_study_minutes, is_active, created_at, updated_at
      FROM availability_rules
      WHERE user_id = ? AND is_active = 1
      ORDER BY weekday ASC, start_time ASC
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async ensureUserProfile(userId, connection = null) {
    const sql = `
      INSERT IGNORE INTO user_profiles (user_id)
      VALUES (?)
    `;
    await runSql(sql, [userId], connection);
  },

  async markOnboardingStarted(userId, { startedAt, currentStep }, connection = null) {
    const sql = `
      UPDATE user_profiles
      SET onboarding_started_at = COALESCE(onboarding_started_at, ?),
          onboarding_skipped_at = NULL,
          onboarding_current_step = COALESCE(onboarding_current_step, ?)
      WHERE user_id = ?
    `;
    await runSql(sql, [toMySqlUtcDateTime(startedAt), currentStep, userId], connection);
  },

  async markOnboardingSkipped(userId, { skippedAt }, connection = null) {
    const sql = `
      UPDATE user_profiles
      SET onboarding_skipped_at = ?
      WHERE user_id = ?
    `;
    await runSql(sql, [toMySqlUtcDateTime(skippedAt), userId], connection);
  },

  async saveAcademicProfile(
    userId,
    {
      educationLevel,
      institution,
      program,
      semester,
      academicPeriod,
      startedAt,
      completedSteps,
      currentStep,
    },
    connection = null
  ) {
    const sql = `
      UPDATE user_profiles
      SET education_level = ?,
          institution = ?,
          program = ?,
          semester = ?,
          academic_period = ?,
          onboarding_started_at = COALESCE(onboarding_started_at, ?),
          onboarding_skipped_at = NULL,
          onboarding_completed_steps_json = ?,
          onboarding_current_step = ?
      WHERE user_id = ?
    `;
    await runSql(
      sql,
      [
        educationLevel,
        institution,
        program,
        semester,
        academicPeriod,
        toMySqlUtcDateTime(startedAt),
        JSON.stringify(completedSteps),
        currentStep,
        userId,
      ],
      connection
    );
  },

  async saveStudyGoals(
    userId,
    {
      dailyStudyGoalMinutes,
      weeklyStudyGoalHours,
      preferredSessionMinutes,
      breakDurationMinutes,
      breakRemindersEnabled,
      schedulingPriority,
      defaultHorizonDays,
      startedAt,
      completedSteps,
      currentStep,
    },
    connection = null
  ) {
    const sql = `
      UPDATE user_profiles
      SET daily_study_goal_minutes = ?,
          weekly_study_goal_hours = ?,
          preferred_session_minutes = ?,
          break_duration_minutes = ?,
          break_reminders_enabled = ?,
          scheduling_priority = ?,
          default_horizon_days = ?,
          onboarding_started_at = COALESCE(onboarding_started_at, ?),
          onboarding_skipped_at = NULL,
          onboarding_completed_steps_json = ?,
          onboarding_current_step = ?
      WHERE user_id = ?
    `;
    await runSql(
      sql,
      [
        dailyStudyGoalMinutes,
        weeklyStudyGoalHours,
        preferredSessionMinutes,
        breakDurationMinutes,
        breakRemindersEnabled ? 1 : 0,
        schedulingPriority,
        defaultHorizonDays,
        toMySqlUtcDateTime(startedAt),
        JSON.stringify(completedSteps),
        currentStep,
        userId,
      ],
      connection
    );
  },

  async updateUserTimezone(userId, timezone, connection = null) {
    const sql = `
      UPDATE users
      SET timezone = ?
      WHERE id = ?
    `;
    await runSql(sql, [timezone, userId], connection);
  },

  /**
   * Idempotently saves initial onboarding subjects into the canonical `subjects` table.
   * Deduplicates against existing active subjects owned by `userId` (by case-insensitive
   * name or code) so repeated onboarding submissions update existing rows rather than
   * inserting duplicates.
   */
  async upsertInitialSubjects(userId, subjects, connection = null) {
    const existing = await this.findActiveSubjectsByUserId(userId, connection);
    const byName = new Map();
    const byCode = new Map();

    for (const row of existing) {
      if (row.name) {
        byName.set(String(row.name).trim().toLowerCase(), row);
      }
      if (row.code) {
        byCode.set(String(row.code).trim().toLowerCase(), row);
      }
    }

    for (const subject of subjects) {
      const nameKey = subject.name.toLowerCase();
      const codeKey = subject.code ? subject.code.toLowerCase() : null;
      const matched = byName.get(nameKey) || (codeKey ? byCode.get(codeKey) : null);

      if (matched) {
        const updateSql = `
          UPDATE subjects
          SET name = ?,
              code = ?,
              difficulty = ?,
              target_minutes = ?,
              color = ?,
              description = ?
          WHERE id = ? AND user_id = ?
        `;
        await runSql(
          updateSql,
          [
            subject.name,
            subject.code,
            subject.difficulty,
            subject.target_minutes,
            subject.color,
            subject.description,
            matched.id,
            userId,
          ],
          connection
        );
      } else {
        const insertSql = `
          INSERT INTO subjects (user_id, name, code, difficulty, target_minutes, color, description, status)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'active')
        `;
        const [result] = await runSql(
          insertSql,
          [
            userId,
            subject.name,
            subject.code,
            subject.difficulty,
            subject.target_minutes,
            subject.color,
            subject.description,
          ],
          connection
        );
        const insertedRow = {
          id: result.insertId,
          user_id: userId,
          ...subject,
          status: 'active',
        };
        byName.set(nameKey, insertedRow);
        if (codeKey) byCode.set(codeKey, insertedRow);
      }
    }

    return this.findActiveSubjectsByUserId(userId, connection);
  },

  /**
   * Atomically replaces recurring weekly availability windows in `availability_rules`
   * for `userId` so repeated submissions stay strictly idempotent with zero duplicates.
   */
  async replaceAvailabilityRules(userId, rules, connection = null) {
    const deleteSql = `
      DELETE FROM availability_rules
      WHERE user_id = ?
    `;
    await runSql(deleteSql, [userId], connection);

    const insertSql = `
      INSERT INTO availability_rules (user_id, weekday, start_time, end_time, max_study_minutes, is_active)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    for (const rule of rules) {
      await runSql(
        insertSql,
        [
          userId,
          rule.weekday,
          rule.start_time,
          rule.end_time,
          rule.max_study_minutes,
          rule.is_active ? 1 : 0,
        ],
        connection
      );
    }

    return this.findAvailabilityRulesByUserId(userId, connection);
  },

  async updateOnboardingProgress(
    userId,
    { startedAt, completedSteps, currentStep, clearSkipped = true },
    connection = null
  ) {
    const sql = clearSkipped
      ? `
        UPDATE user_profiles
        SET onboarding_started_at = COALESCE(onboarding_started_at, ?),
            onboarding_skipped_at = NULL,
            onboarding_completed_steps_json = ?,
            onboarding_current_step = ?
        WHERE user_id = ?
      `
      : `
        UPDATE user_profiles
        SET onboarding_started_at = COALESCE(onboarding_started_at, ?),
            onboarding_completed_steps_json = ?,
            onboarding_current_step = ?
        WHERE user_id = ?
      `;

    await runSql(
      sql,
      [toMySqlUtcDateTime(startedAt), JSON.stringify(completedSteps), currentStep, userId],
      connection
    );
  },

  async markOnboardingCompleted(
    userId,
    { completedAt, notificationPreferences, completedSteps },
    connection = null
  ) {
    const timestamp = toMySqlUtcDateTime(completedAt);
    if (notificationPreferences !== null && notificationPreferences !== undefined) {
      const sql = `
        UPDATE user_profiles
        SET notification_preferences_json = ?,
            onboarding_started_at = COALESCE(onboarding_started_at, ?),
            onboarding_skipped_at = NULL,
            onboarding_completed_steps_json = ?,
            onboarding_current_step = 'completed',
            onboarding_completed_at = COALESCE(onboarding_completed_at, ?)
        WHERE user_id = ?
      `;
      await runSql(
        sql,
        [
          JSON.stringify(notificationPreferences),
          timestamp,
          JSON.stringify(completedSteps),
          timestamp,
          userId,
        ],
        connection
      );
    } else {
      const sql = `
        UPDATE user_profiles
        SET onboarding_started_at = COALESCE(onboarding_started_at, ?),
            onboarding_skipped_at = NULL,
            onboarding_completed_steps_json = ?,
            onboarding_current_step = 'completed',
            onboarding_completed_at = COALESCE(onboarding_completed_at, ?)
        WHERE user_id = ?
      `;
      await runSql(
        sql,
        [timestamp, JSON.stringify(completedSteps), timestamp, userId],
        connection
      );
    }
  },
};

export default onboardingRepository;
