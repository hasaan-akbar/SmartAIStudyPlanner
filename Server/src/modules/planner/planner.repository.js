import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Study plans & scheduled sessions data-access layer (`study_plans`, `study_sessions`,
 * plus read-only planner context joins across `users`, `user_profiles`, `subjects`,
 * `tasks`, `exams`, `availability_rules`, `availability_exceptions`).
 *
 * Security & Integrity Rules:
 * - 100% parameterized SQL (`?` placeholders).
 * - Strictly scoped to authenticated `user_id = ?` on every read and write (BR-01).
 * - Supports transactional `connection` injection for atomic plan persistence & activation (BR-08).
 */
export const plannerRepository = {
  /**
   * Loads the authenticated user's persisted academic context needed for study plan generation
   * and deterministic validation. Never selects credentials, tokens, or billing secrets.
   */
  async findUserPlannerContext(userId, connection = null) {
    const [
      [profileRows],
      [subjectRows],
      [taskRows],
      [examRows],
      [ruleRows],
      [exceptionRows],
      [confirmedSessionRows],
    ] = await Promise.all([
      runSql(
        `SELECT u.id,
                u.timezone,
                COALESCE(p.daily_study_goal_minutes, 180) AS daily_study_goal_minutes,
                COALESCE(p.preferred_session_minutes, 60) AS preferred_session_minutes,
                COALESCE(p.break_duration_minutes, 15) AS break_duration_minutes,
                COALESCE(p.scheduling_priority, 'exam-first') AS scheduling_priority
         FROM users u
         LEFT JOIN user_profiles p ON p.user_id = u.id
         WHERE u.id = ?
         LIMIT 1`,
        [userId],
        connection
      ),
      runSql(
        `SELECT id, user_id, name, code, difficulty, target_minutes, color, status
         FROM subjects
         WHERE user_id = ? AND status = 'active'
         ORDER BY id ASC`,
        [userId],
        connection
      ),
      runSql(
        `SELECT id, user_id, subject_id, title, due_at, priority, estimated_minutes, status
         FROM tasks
         WHERE user_id = ? AND status <> 'completed'
         ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END ASC, due_at ASC, id ASC`,
        [userId],
        connection
      ),
      runSql(
        `SELECT id, user_id, subject_id, title, starts_at, importance, location
         FROM exams
         WHERE user_id = ?
         ORDER BY starts_at ASC, id ASC`,
        [userId],
        connection
      ),
      runSql(
        `SELECT id, user_id, weekday, start_time, end_time, max_study_minutes, is_active
         FROM availability_rules
         WHERE user_id = ? AND is_active = 1
         ORDER BY weekday ASC, start_time ASC`,
        [userId],
        connection
      ),
      runSql(
        `SELECT id, user_id, starts_at, ends_at, exception_type, notes
         FROM availability_exceptions
         WHERE user_id = ?
         ORDER BY starts_at ASC`,
        [userId],
        connection
      ),
      runSql(
        `SELECT ss.id, ss.plan_id, ss.subject_id, ss.task_id, ss.title,
                ss.starts_at, ss.ends_at, ss.planned_minutes, ss.actual_minutes, ss.status
         FROM study_sessions ss
         LEFT JOIN study_plans sp ON sp.id = ss.plan_id
         WHERE ss.user_id = ?
           AND ss.status <> 'skipped'
           AND (ss.plan_id IS NULL OR sp.status = 'active' OR ss.status IN ('completed', 'in_progress'))
         ORDER BY ss.starts_at ASC`,
        [userId],
        connection
      ),
    ]);

    return {
      profile: Array.isArray(profileRows) ? profileRows[0] || null : null,
      subjects: Array.isArray(subjectRows) ? subjectRows : [],
      tasks: Array.isArray(taskRows) ? taskRows : [],
      exams: Array.isArray(examRows) ? examRows : [],
      availabilityRules: Array.isArray(ruleRows) ? ruleRows : [],
      availabilityExceptions: Array.isArray(exceptionRows) ? exceptionRows : [],
      existingConfirmedSessions: Array.isArray(confirmedSessionRows) ? confirmedSessionRows : [],
    };
  },

  async findPlansByUser(userId, { status = null } = {}, connection = null) {
    const whereClauses = ['user_id = ?'];
    const params = [userId];
    if (status && ['draft', 'active', 'archived'].includes(status)) {
      whereClauses.push('status = ?');
      params.push(status);
    }

    const sql = `
      SELECT id, user_id, title, status, generation_source, version_no, idempotency_key,
             planning_start_date, planning_end_date, metadata_json, generated_at, created_at, updated_at
      FROM study_plans
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY created_at DESC, id DESC
      LIMIT 50
    `;
    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findActivePlanForUser(userId, connection = null) {
    const sql = `
      SELECT id, user_id, title, status, generation_source, version_no, idempotency_key,
             planning_start_date, planning_end_date, metadata_json, generated_at, created_at, updated_at
      FROM study_plans
      WHERE user_id = ? AND status = 'active'
      ORDER BY updated_at DESC, id DESC
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findPlanByIdForUser(planId, userId, connection = null) {
    const sql = `
      SELECT id, user_id, title, status, generation_source, version_no, idempotency_key,
             planning_start_date, planning_end_date, metadata_json, generated_at, created_at, updated_at
      FROM study_plans
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [planId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findPlanByIdempotencyKeyForUser(userId, idempotencyKey, connection = null) {
    if (!idempotencyKey) return null;
    const sql = `
      SELECT id, user_id, title, status, generation_source, version_no, idempotency_key,
             planning_start_date, planning_end_date, metadata_json, generated_at, created_at, updated_at
      FROM study_plans
      WHERE user_id = ? AND idempotency_key = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId, idempotencyKey], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findSessionsByPlanId(planId, userId, connection = null) {
    const sql = `
      SELECT ss.id, ss.plan_id, ss.user_id, ss.subject_id, ss.task_id, ss.title,
             ss.starts_at, ss.ends_at, ss.planned_minutes, ss.actual_minutes, ss.status, ss.notes,
             s.name AS subject_name, s.code AS subject_code, s.color AS subject_color
      FROM study_sessions ss
      LEFT JOIN subjects s ON s.id = ss.subject_id AND s.user_id = ss.user_id
      WHERE ss.plan_id = ? AND ss.user_id = ?
      ORDER BY ss.starts_at ASC, ss.id ASC
    `;
    const [rows] = await runSql(sql, [planId, userId], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findConfirmedSessionsForUser(userId, { excludePlanId = null } = {}, connection = null) {
    const whereClauses = [
      'ss.user_id = ?',
      "ss.status <> 'skipped'",
      "(ss.plan_id IS NULL OR sp.status = 'active' OR ss.status IN ('completed', 'in_progress'))",
    ];
    const params = [userId];

    if (excludePlanId !== null && excludePlanId !== undefined) {
      whereClauses.push('(ss.plan_id IS NULL OR ss.plan_id <> ?)');
      params.push(Number(excludePlanId));
    }

    const sql = `
      SELECT ss.id, ss.plan_id, ss.subject_id, ss.task_id, ss.title,
             ss.starts_at, ss.ends_at, ss.planned_minutes, ss.status
      FROM study_sessions ss
      LEFT JOIN study_plans sp ON sp.id = ss.plan_id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY ss.starts_at ASC
    `;
    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows : [];
  },

  async createPlanWithMetadata(
    userId,
    {
      title,
      status = 'draft',
      generationSource = 'deterministic',
      versionNo = 1,
      idempotencyKey = null,
      planningStartDate,
      planningEndDate,
      metadata = {},
      generatedAt = new Date(),
    },
    connection = null
  ) {
    const sql = `
      INSERT INTO study_plans (
        user_id, title, status, generation_source, version_no, idempotency_key,
        planning_start_date, planning_end_date, metadata_json, generated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        String(title || 'Generated Study Plan').slice(0, 160),
        status,
        generationSource,
        versionNo,
        idempotencyKey ?? null,
        planningStartDate ?? null,
        planningEndDate ?? null,
        JSON.stringify(metadata || {}),
        toMySqlUtcDateTime(generatedAt),
      ],
      connection
    );
    return this.findPlanByIdForUser(result.insertId, userId, connection);
  },

  async updatePlanDraft(
    planId,
    userId,
    { title, status, generationSource, versionNo, planningStartDate, planningEndDate, metadata, generatedAt },
    connection = null
  ) {
    const assignments = [];
    const params = [];

    if (title !== undefined) {
      assignments.push('title = ?');
      params.push(String(title).slice(0, 160));
    }
    if (status !== undefined) {
      assignments.push('status = ?');
      params.push(status);
    }
    if (generationSource !== undefined) {
      assignments.push('generation_source = ?');
      params.push(generationSource);
    }
    if (versionNo !== undefined) {
      assignments.push('version_no = ?');
      params.push(Number(versionNo));
    }
    if (planningStartDate !== undefined) {
      assignments.push('planning_start_date = ?');
      params.push(planningStartDate);
    }
    if (planningEndDate !== undefined) {
      assignments.push('planning_end_date = ?');
      params.push(planningEndDate);
    }
    if (metadata !== undefined) {
      assignments.push('metadata_json = ?');
      params.push(JSON.stringify(metadata || {}));
    }
    if (generatedAt !== undefined) {
      assignments.push('generated_at = ?');
      params.push(toMySqlUtcDateTime(generatedAt));
    }

    if (assignments.length === 0) {
      return this.findPlanByIdForUser(planId, userId, connection);
    }

    params.push(planId, userId);
    const sql = `
      UPDATE study_plans
      SET ${assignments.join(', ')}
      WHERE id = ? AND user_id = ?
    `;
    await runSql(sql, params, connection);
    return this.findPlanByIdForUser(planId, userId, connection);
  },

  /**
   * Atomically activates a confirmed plan (BR-08):
   * 1. Archives any previously active study_plans for `userId`.
   * 2. Removes only uncompleted `scheduled` sessions belonging to superseded plans
   *    (strictly preserving `completed` and `in_progress` sessions when `preserveCompletedSessions` is true,
   *    and never touching standalone sessions where `plan_id IS NULL`).
   * 3. Replaces scheduled sessions on `planId` with the validated approved sessions.
   * 4. Marks `planId` as `status = 'active'` with updated metadata.
   */
  async activatePlanWithSessions(
    planId,
    userId,
    { title, sessions = [], preserveCompletedSessions = true, metadata = {} },
    connection = null
  ) {
    // 1. Archive previously active plans for this user
    await runSql(
      `UPDATE study_plans
       SET status = 'archived'
       WHERE user_id = ? AND status = 'active' AND id <> ?`,
      [userId, planId],
      connection
    );

    // 2. Clean superseded future scheduled sessions from archived plans while preserving history
    if (preserveCompletedSessions) {
      await runSql(
        `DELETE ss FROM study_sessions ss
         INNER JOIN study_plans sp ON sp.id = ss.plan_id
         WHERE ss.user_id = ?
           AND ss.plan_id <> ?
           AND sp.status = 'archived'
           AND ss.status = 'scheduled'`,
        [userId, planId],
        connection
      );
      await runSql(
        `DELETE FROM study_sessions
         WHERE user_id = ? AND plan_id = ? AND status = 'scheduled'`,
        [userId, planId],
        connection
      );
    } else {
      await runSql(
        `DELETE ss FROM study_sessions ss
         INNER JOIN study_plans sp ON sp.id = ss.plan_id
         WHERE ss.user_id = ?
           AND ss.plan_id <> ?
           AND sp.status = 'archived'
           AND ss.status IN ('scheduled', 'paused')`,
        [userId, planId],
        connection
      );
      await runSql(
        `DELETE FROM study_sessions
         WHERE user_id = ? AND plan_id = ? AND status IN ('scheduled', 'paused')`,
        [userId, planId],
        connection
      );
    }

    // 3. Insert approved sessions into study_sessions
    const insertSql = `
      INSERT INTO study_sessions (
        plan_id, user_id, subject_id, task_id, title,
        starts_at, ends_at, planned_minutes, status, notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?)
    `;

    for (const s of sessions) {
      await runSql(
        insertSql,
        [
          planId,
          userId,
          s.subject_id ?? null,
          s.task_id ?? null,
          String(s.title || 'Study Session').slice(0, 160),
          toMySqlUtcDateTime(s.starts_at),
          toMySqlUtcDateTime(s.ends_at),
          Math.max(15, Math.min(240, Number(s.planned_minutes || 60))),
          s.rationale ? String(s.rationale).slice(0, 1000) : null,
        ],
        connection
      );
    }

    // 4. Mark plan active with updated metadata
    const updatedPlan = await this.updatePlanDraft(
      planId,
      userId,
      {
        title,
        status: 'active',
        metadata,
      },
      connection
    );
    const persistedSessions = await this.findSessionsByPlanId(planId, userId, connection);

    return {
      plan: updatedPlan,
      sessions: persistedSessions,
    };
  },

  /**
   * Safely deletes an owned plan while preserving completed/in_progress session history (BR-08).
   */
  async deletePlanForUser(planId, userId, connection = null) {
    // Preserve completed/in_progress sessions by unlinking plan_id
    await runSql(
      `UPDATE study_sessions
       SET plan_id = NULL
       WHERE plan_id = ? AND user_id = ? AND status IN ('completed', 'in_progress')`,
      [planId, userId],
      connection
    );

    // Delete remaining unstarted scheduled sessions belonging to this plan
    await runSql(
      `DELETE FROM study_sessions
       WHERE plan_id = ? AND user_id = ? AND status NOT IN ('completed', 'in_progress')`,
      [planId, userId],
      connection
    );

    const [result] = await runSql(
      `DELETE FROM study_plans
       WHERE id = ? AND user_id = ?`,
      [planId, userId],
      connection
    );
    return result?.affectedRows || 0;
  },
};

export default plannerRepository;
