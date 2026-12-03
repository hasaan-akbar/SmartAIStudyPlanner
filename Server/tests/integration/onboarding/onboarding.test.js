import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ACCOUNT_STATUSES, ROLES } from '../../../src/constants/roles.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { notFound } from '../../../src/middleware/notFound.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import {
  createOnboardingController,
  createOnboardingRouter,
} from '../../../src/modules/onboarding/onboarding.routes.js';
import { createOnboardingService } from '../../../src/modules/onboarding/onboarding.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory repository mirroring the exact `onboardingRepository` MySQL contract
 * for isolated, deterministic, zero-side-effect integration & security testing.
 */
function createInMemoryOnboardingRepository() {
  let nextSubjectId = 1;
  let nextRuleId = 1;

  const users = new Map();
  const profiles = new Map();
  const subjects = [];
  const availabilityRules = [];

  function seedUser({ id, name, email, timezone = 'UTC', withProfile = false }) {
    users.set(id, {
      id,
      name,
      email,
      role: ROLES.STUDENT,
      account_status: ACCOUNT_STATUSES.ACTIVE,
      timezone,
    });
    if (withProfile) {
      profiles.set(id, createDefaultProfile(id));
    }
  }

  function createDefaultProfile(userId) {
    return {
      user_id: userId,
      avatar_url: null,
      education_level: null,
      institution: null,
      program: null,
      semester: null,
      academic_period: null,
      daily_study_goal_minutes: 180,
      weekly_study_goal_hours: null,
      preferred_session_minutes: 60,
      break_duration_minutes: 10,
      break_reminders_enabled: 1,
      default_horizon_days: 14,
      scheduling_priority: 'balanced',
      notification_preferences_json: null,
      onboarding_started_at: null,
      onboarding_skipped_at: null,
      onboarding_current_step: null,
      onboarding_completed_steps_json: null,
      onboarding_completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  return {
    _state: { users, profiles, subjects, availabilityRules },
    seedUser,

    async findUserAndProfile(userId) {
      const user = users.get(userId);
      if (!user) return null;
      const profile = profiles.get(userId) || {};
      return {
        user_id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        account_status: user.account_status,
        timezone: user.timezone,
        profile_user_id: profile.user_id ?? null,
        avatar_url: profile.avatar_url ?? null,
        education_level: profile.education_level ?? null,
        institution: profile.institution ?? null,
        program: profile.program ?? null,
        semester: profile.semester ?? null,
        academic_period: profile.academic_period ?? null,
        daily_study_goal_minutes: profile.daily_study_goal_minutes ?? 180,
        weekly_study_goal_hours: profile.weekly_study_goal_hours ?? null,
        preferred_session_minutes: profile.preferred_session_minutes ?? 60,
        break_duration_minutes: profile.break_duration_minutes ?? 10,
        break_reminders_enabled: profile.break_reminders_enabled ?? 1,
        default_horizon_days: profile.default_horizon_days ?? 14,
        scheduling_priority: profile.scheduling_priority ?? 'balanced',
        notification_preferences_json: profile.notification_preferences_json ?? null,
        onboarding_started_at: profile.onboarding_started_at ?? null,
        onboarding_skipped_at: profile.onboarding_skipped_at ?? null,
        onboarding_current_step: profile.onboarding_current_step ?? null,
        onboarding_completed_steps_json: profile.onboarding_completed_steps_json ?? null,
        onboarding_completed_at: profile.onboarding_completed_at ?? null,
      };
    },

    async findActiveSubjectsByUserId(userId) {
      return subjects
        .filter((s) => s.user_id === userId && s.status === 'active')
        .sort((a, b) => a.id - b.id);
    },

    async findAvailabilityRulesByUserId(userId) {
      return availabilityRules
        .filter((r) => r.user_id === userId && r.is_active === 1)
        .sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));
    },

    async ensureUserProfile(userId) {
      if (!profiles.has(userId)) {
        profiles.set(userId, createDefaultProfile(userId));
      }
    },

    async markOnboardingStarted(userId, { startedAt, currentStep }) {
      const profile = profiles.get(userId);
      if (!profile.onboarding_started_at) {
        profile.onboarding_started_at = startedAt.toISOString();
      }
      profile.onboarding_skipped_at = null;
      if (!profile.onboarding_current_step) {
        profile.onboarding_current_step = currentStep;
      }
    },

    async markOnboardingSkipped(userId, { skippedAt }) {
      const profile = profiles.get(userId);
      profile.onboarding_skipped_at = skippedAt.toISOString();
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
      }
    ) {
      const profile = profiles.get(userId);
      profile.education_level = educationLevel;
      profile.institution = institution;
      profile.program = program;
      profile.semester = semester;
      profile.academic_period = academicPeriod;
      if (!profile.onboarding_started_at) {
        profile.onboarding_started_at = startedAt.toISOString();
      }
      profile.onboarding_skipped_at = null;
      profile.onboarding_completed_steps_json = JSON.stringify(completedSteps);
      profile.onboarding_current_step = currentStep;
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
      }
    ) {
      const profile = profiles.get(userId);
      profile.daily_study_goal_minutes = dailyStudyGoalMinutes;
      profile.weekly_study_goal_hours = weeklyStudyGoalHours;
      profile.preferred_session_minutes = preferredSessionMinutes;
      profile.break_duration_minutes = breakDurationMinutes;
      profile.break_reminders_enabled = breakRemindersEnabled ? 1 : 0;
      profile.scheduling_priority = schedulingPriority;
      profile.default_horizon_days = defaultHorizonDays;
      if (!profile.onboarding_started_at) {
        profile.onboarding_started_at = startedAt.toISOString();
      }
      profile.onboarding_skipped_at = null;
      profile.onboarding_completed_steps_json = JSON.stringify(completedSteps);
      profile.onboarding_current_step = currentStep;
    },

    async updateUserTimezone(userId, timezone) {
      const user = users.get(userId);
      if (user) {
        user.timezone = timezone;
      }
    },

    async upsertInitialSubjects(userId, incoming) {
      const existing = await this.findActiveSubjectsByUserId(userId);
      const byName = new Map();
      const byCode = new Map();

      for (const row of existing) {
        byName.set(row.name.toLowerCase(), row);
        if (row.code) byCode.set(row.code.toLowerCase(), row);
      }

      for (const subject of incoming) {
        const nameKey = subject.name.toLowerCase();
        const codeKey = subject.code ? subject.code.toLowerCase() : null;
        const matched = byName.get(nameKey) || (codeKey ? byCode.get(codeKey) : null);

        if (matched) {
          matched.name = subject.name;
          matched.code = subject.code;
          matched.difficulty = subject.difficulty;
          matched.target_minutes = subject.target_minutes;
          matched.color = subject.color;
          matched.description = subject.description;
        } else {
          const created = {
            id: nextSubjectId++,
            user_id: userId,
            name: subject.name,
            code: subject.code,
            difficulty: subject.difficulty,
            target_minutes: subject.target_minutes,
            color: subject.color,
            description: subject.description,
            status: 'active',
          };
          subjects.push(created);
          byName.set(nameKey, created);
          if (codeKey) byCode.set(codeKey, created);
        }
      }

      return this.findActiveSubjectsByUserId(userId);
    },

    async replaceAvailabilityRules(userId, incomingRules) {
      for (let i = availabilityRules.length - 1; i >= 0; i -= 1) {
        if (availabilityRules[i].user_id === userId) {
          availabilityRules.splice(i, 1);
        }
      }

      for (const rule of incomingRules) {
        availabilityRules.push({
          id: nextRuleId++,
          user_id: userId,
          weekday: rule.weekday,
          start_time: rule.start_time,
          end_time: rule.end_time,
          max_study_minutes: rule.max_study_minutes,
          is_active: rule.is_active ? 1 : 0,
        });
      }

      return this.findAvailabilityRulesByUserId(userId);
    },

    async updateOnboardingProgress(userId, { startedAt, completedSteps, currentStep, clearSkipped }) {
      const profile = profiles.get(userId);
      if (!profile.onboarding_started_at) {
        profile.onboarding_started_at = startedAt.toISOString();
      }
      if (clearSkipped) {
        profile.onboarding_skipped_at = null;
      }
      profile.onboarding_completed_steps_json = JSON.stringify(completedSteps);
      profile.onboarding_current_step = currentStep;
    },

    async markOnboardingCompleted(userId, { completedAt, notificationPreferences, completedSteps }) {
      const profile = profiles.get(userId);
      const iso = completedAt.toISOString();
      if (!profile.onboarding_started_at) {
        profile.onboarding_started_at = iso;
      }
      profile.onboarding_skipped_at = null;
      profile.onboarding_completed_steps_json = JSON.stringify(completedSteps);
      profile.onboarding_current_step = 'completed';
      if (!profile.onboarding_completed_at) {
        profile.onboarding_completed_at = iso;
      }
      if (notificationPreferences !== null && notificationPreferences !== undefined) {
        profile.notification_preferences_json = JSON.stringify(notificationPreferences);
      }
    },
  };
}

function buildTokenForUser(user) {
  return signAccessToken(
    {
      sub: user.id,
      email: user.email,
      role: ROLES.STUDENT,
      name: user.name,
    },
    process.env.JWT_SECRET,
    '15m'
  );
}

describe('Module 02 — User Onboarding Backend API', () => {
  let server;
  let baseUrl;
  let repository;
  let currentTimeMs;
  let tokenUserA;
  let tokenUserB;
  const savedJwtSecret = process.env.JWT_SECRET;

  before(async () => {
    process.env.JWT_SECRET = 'onboarding-test-access-secret-key-minimum-32-chars!!';
    currentTimeMs = Date.parse('2026-09-01T10:00:00.000Z');

    repository = createInMemoryOnboardingRepository();
    repository.seedUser({
      id: 101,
      name: 'Ayesha Student',
      email: 'ayesha@example.edu',
      timezone: 'UTC',
      withProfile: false,
    });
    repository.seedUser({
      id: 202,
      name: 'Bilal Student',
      email: 'bilal@example.edu',
      timezone: 'UTC',
      withProfile: true,
    });

    tokenUserA = buildTokenForUser(repository._state.users.get(101));
    tokenUserB = buildTokenForUser(repository._state.users.get(202));

    const onboardingService = createOnboardingService({
      repository,
      transactionRunner: async (work) => work(null),
      getNow: () => new Date(currentTimeMs),
    });

    const controller = createOnboardingController({ service: onboardingService });
    const onboardingRouter = createOnboardingRouter({ controller });

    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(requestLogger);
    app.use('/api/v1/onboarding', onboardingRouter);
    app.use(notFound);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1/onboarding`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (savedJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = savedJwtSecret;
    }
  });

  async function apiRequest(path, { method = 'GET', token = null, body = undefined } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await response.json();
    return { status: response.status, body: json };
  }

  it('rejects unauthenticated requests across all onboarding endpoints with 401', async () => {
    const endpoints = [
      ['GET', '/status'],
      ['POST', '/start'],
      ['POST', '/skip'],
      ['GET', '/academic-profile'],
      ['PUT', '/academic-profile'],
      ['GET', '/subjects'],
      ['PUT', '/subjects'],
      ['GET', '/goals'],
      ['PUT', '/goals'],
      ['GET', '/availability'],
      ['PUT', '/availability'],
      ['POST', '/complete'],
    ];

    for (const [method, path] of endpoints) {
      const res = await apiRequest(path, { method, body: method === 'GET' ? undefined : {} });
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED, `Expected 401 for ${method} ${path}`);
      assert.equal(res.body.success, false);
      assert.equal(res.body.code, ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('returns accurate initial status for a brand-new user with no profile row yet', async () => {
    const res = await apiRequest('/status', { token: tokenUserA });
    assert.equal(res.status, HTTP_STATUS.OK);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.completed, false);
    assert.equal(res.body.data.started, false);
    assert.equal(res.body.data.skipped, false);
    assert.deepEqual(res.body.data.completedSteps, []);
    assert.equal(res.body.data.currentStep, 'profile');
    assert.equal(res.body.data.progressPercent, 0);
    assert.equal(res.body.data.summary.subjectsCount, 0);
  });

  it('supports idempotent onboarding start and preserves original start timestamp', async () => {
    const first = await apiRequest('/start', { method: 'POST', token: tokenUserA });
    assert.equal(first.status, HTTP_STATUS.OK);
    assert.equal(first.body.data.started, true);
    assert.equal(first.body.data.onboarding_started_at, '2026-09-01T10:00:00.000Z');

    currentTimeMs += 60_000;
    const second = await apiRequest('/start', { method: 'POST', token: tokenUserA });
    assert.equal(second.status, HTTP_STATUS.OK);
    assert.equal(second.body.data.onboarding_started_at, '2026-09-01T10:00:00.000Z');
  });

  it('validates and saves academic profile (Step 1), supports partial skip, and reloads cleanly', async () => {
    // Reject invalid payload
    const bad = await apiRequest('/academic-profile', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        education_level: 'high-school',
        institution: 'A',
        program: '',
        semester: 'winter-99',
        academic_period: '26',
      },
    });
    assert.equal(bad.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(bad.body.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(bad.body.details.education_level);
    assert.ok(bad.body.details.institution);
    assert.ok(bad.body.details.program);
    assert.ok(bad.body.details.semester);
    assert.ok(bad.body.details.academic_period);

    // Valid academic profile save
    const saved = await apiRequest('/academic-profile', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        education_level: 'undergraduate',
        institution: 'FAST National University',
        program: 'B.S. Computer Science',
        semester: 'fall',
        academic_period: 'Sep 2026 - Dec 2026',
      },
    });
    assert.equal(saved.status, HTTP_STATUS.OK);
    assert.equal(saved.body.data.saved, true);
    assert.equal(saved.body.data.profile.institution, 'FAST National University');
    assert.equal(saved.body.data.profile.institutionName, 'FAST National University');
    assert.deepEqual(saved.body.data.completedSteps, ['profile']);
    assert.equal(saved.body.data.currentStep, 'subjects');

    // Skip onboarding after Step 1 — must preserve saved profile
    const skipped = await apiRequest('/skip', { method: 'POST', token: tokenUserA });
    assert.equal(skipped.status, HTTP_STATUS.OK);
    assert.equal(skipped.body.data.skipped, true);
    assert.deepEqual(skipped.body.data.completedSteps, ['profile']);
    assert.equal(skipped.body.data.progressPercent, 25);

    const fetched = await apiRequest('/academic-profile', { token: tokenUserA });
    assert.equal(fetched.status, HTTP_STATUS.OK);
    assert.equal(fetched.body.data.profile.program, 'B.S. Computer Science');
  });

  it('saves initial subjects (Step 2) idempotently without duplicating rows on repeat submissions', async () => {
    // Reject duplicate names in payload
    const dupRes = await apiRequest('/subjects', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        subjects: [
          { name: 'Operating Systems', code: 'CS-301', difficulty: 'intensive', target_hours: 6 },
          { name: 'operating systems', code: 'CS-302', difficulty: 'standard', target_hours: 3 },
        ],
      },
    });
    assert.equal(dupRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(dupRes.body.code, ERROR_CODES.VALIDATION_ERROR);

    // Save initial subjects
    const first = await apiRequest('/subjects', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        subjects: [
          {
            name: 'Operating Systems',
            code: 'CS-301',
            difficulty: 'Intensive',
            targetHours: 6,
            color: '#0F766E',
            description: 'Kernel scheduling & concurrency',
          },
          {
            name: 'Database Systems',
            code: 'CS-302',
            difficulty: 'Challenging',
            target_hours: 4.5,
            color: 'navy',
          },
        ],
      },
    });
    assert.equal(first.status, HTTP_STATUS.OK);
    assert.equal(first.body.data.count, 2);
    assert.equal(first.body.data.subjects[0].difficulty, 'intensive');
    assert.equal(first.body.data.subjects[0].color, 'teal');
    assert.equal(first.body.data.subjects[0].target_minutes, 360);
    assert.deepEqual(first.body.data.completedSteps, ['profile', 'subjects']);
    assert.equal(first.body.data.currentStep, 'goals');

    // Re-submit overlapping subjects (updated hours) + 1 new subject — must NOT duplicate!
    const repeat = await apiRequest('/subjects', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        subjects: [
          {
            name: 'Operating Systems',
            code: 'CS-301',
            difficulty: 'intensive',
            target_hours: 7,
            color: 'crimson',
          },
          {
            name: 'Software Engineering',
            code: 'CS-303',
            difficulty: 'standard',
            target_hours: 3,
            color: 'indigo',
          },
        ],
      },
    });
    assert.equal(repeat.status, HTTP_STATUS.OK);
    assert.equal(repeat.body.data.count, 3);
    const osSubject = repeat.body.data.subjects.find((s) => s.code === 'CS-301');
    assert.equal(osSubject.target_minutes, 420);
    assert.equal(osSubject.color, 'crimson');
  });

  it('validates and saves study goals & preferences (Step 3) including cross-field consistency', async () => {
    // Reject session length > daily capacity & invalid timezone
    const bad = await apiRequest('/goals', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        daily_capacity_hours: 1.0,
        preferred_session_minutes: 90,
        timezone: 'Mars/Olympus_Mons',
      },
    });
    assert.equal(bad.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(bad.body.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(bad.body.details.preferred_session_minutes);
    assert.ok(bad.body.details.timezone);

    // Valid goals payload
    const saved = await apiRequest('/goals', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        dailyCapacityHours: 4.5,
        weeklyGoalHours: 22,
        preferredDurationMinutes: 90,
        breakDurationMinutes: 15,
        breakRemindersEnabled: true,
        priorityStrategy: 'exam-first',
        defaultHorizonDays: 14,
        timezone: 'Asia/Karachi',
      },
    });
    assert.equal(saved.status, HTTP_STATUS.OK);
    assert.equal(saved.body.data.goals.daily_study_goal_minutes, 270);
    assert.equal(saved.body.data.goals.weekly_study_goal_hours, 22);
    assert.equal(saved.body.data.goals.preferred_session_minutes, 90);
    assert.equal(saved.body.data.goals.break_duration_minutes, 15);
    assert.equal(saved.body.data.goals.scheduling_priority, 'exam-first');
    assert.equal(saved.body.data.goals.timezone, 'Asia/Karachi');
    assert.deepEqual(saved.body.data.completedSteps, ['profile', 'subjects', 'goals']);
    assert.equal(saved.body.data.currentStep, 'availability');
  });

  it('validates non-overlapping weekly availability (Step 4) and replaces rules idempotently', async () => {
    // Reject overlapping windows on Monday
    const overlap = await apiRequest('/availability', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [
          { weekday: 1, start_time: '09:00', end_time: '12:00' },
          { weekday: 1, start_time: '11:30', end_time: '14:00' },
        ],
      },
    });
    assert.equal(overlap.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(overlap.body.code, ERROR_CODES.VALIDATION_ERROR);

    // Reject start >= end
    const inverted = await apiRequest('/availability', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [{ weekday: 2, start_time: '18:00', end_time: '17:00' }],
      },
    });
    assert.equal(inverted.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(inverted.body.code, ERROR_CODES.VALIDATION_ERROR);

    // Save valid schedule including adjacent windows (09:00-11:00 and 11:00-13:00 are allowed)
    const first = await apiRequest('/availability', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [
          { weekday: 1, start_time: '09:00', end_time: '11:00', is_active: true },
          { weekday: 1, start_time: '11:00', end_time: '13:00', is_active: true },
          { weekday: 3, start_time: '14:00', end_time: '17:30', is_active: true },
        ],
        daily_capacities: [
          { weekday: 1, is_active: true, max_study_minutes: 210 },
          { weekday: 3, is_active: true, max_study_minutes: 180 },
        ],
        timezone: 'Asia/Karachi',
      },
    });
    assert.equal(first.status, HTTP_STATUS.OK);
    assert.equal(first.body.data.rules.length, 3);
    assert.equal(first.body.data.summary.activeDays, 2);
    assert.equal(first.body.data.summary.totalWeeklyCapacityHours, 6.5);
    assert.deepEqual(first.body.data.completedSteps, [
      'profile',
      'subjects',
      'goals',
      'availability',
    ]);
    assert.equal(first.body.data.currentStep, 'complete');

    // Re-submit updated availability — must replace cleanly without duplicating rules
    const second = await apiRequest('/availability', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [
          { weekday: 1, start_time: '09:00', end_time: '12:00', max_study_minutes: 180 },
          { weekday: 2, start_time: '14:00', end_time: '17:00', max_study_minutes: 180 },
          { weekday: 4, start_time: '18:00', end_time: '20:30', max_study_minutes: 150 },
        ],
      },
    });
    assert.equal(second.status, HTTP_STATUS.OK);
    assert.equal(second.body.data.rules.length, 3);
    assert.equal(second.body.data.summary.activeDays, 3);
    assert.equal(second.body.data.summary.totalWeeklyCapacityHours, 8.5);
  });

  it('completes onboarding atomically, persists notification preferences, and stays idempotent', async () => {
    // Reject malformed notification preferences
    const bad = await apiRequest('/complete', {
      method: 'POST',
      token: tokenUserA,
      body: {
        notification_preferences: {
          session_reminders: 'yes-please',
          unknown_flag: true,
        },
      },
    });
    assert.equal(bad.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(bad.body.code, ERROR_CODES.VALIDATION_ERROR);

    currentTimeMs = Date.parse('2026-09-01T10:15:00.000Z');
    const first = await apiRequest('/complete', {
      method: 'POST',
      token: tokenUserA,
      body: {
        notification_preferences: {
          sessionReminders: true,
          deadlineAlerts: true,
          weeklySummary: false,
        },
      },
    });
    assert.equal(first.status, HTTP_STATUS.OK);
    assert.equal(first.body.data.completed, true);
    assert.equal(first.body.data.alreadyCompleted, false);
    assert.equal(first.body.data.onboarding_completed_at, '2026-09-01T10:15:00.000Z');
    assert.deepEqual(first.body.data.notification_preferences, {
      session_reminders: true,
      deadline_alerts: true,
      weekly_summary: false,
    });
    assert.equal(first.body.data.summary.subjectsCount, 3);
    assert.match(first.body.data.summary.availability.headline, /3 active days/);
    assert.match(first.body.data.summary.availability.detail, /Mon, Tue, Thu/);

    // Repeat completion later — preserves original timestamp and marks alreadyCompleted: true
    currentTimeMs = Date.parse('2026-09-02T12:00:00.000Z');
    const second = await apiRequest('/complete', {
      method: 'POST',
      token: tokenUserA,
      body: {},
    });
    assert.equal(second.status, HTTP_STATUS.OK);
    assert.equal(second.body.data.alreadyCompleted, true);
    assert.equal(second.body.data.onboarding_completed_at, '2026-09-01T10:15:00.000Z');

    const statusAfter = await apiRequest('/status', { token: tokenUserA });
    assert.equal(statusAfter.body.data.completed, true);
    assert.equal(statusAfter.body.data.currentStep, 'completed');
    assert.equal(statusAfter.body.data.progressPercent, 100);
  });

  it('enforces strict user ownership isolation and ignores client-supplied user_id', async () => {
    // User B status is completely untouched by User A's completed onboarding
    const statusB = await apiRequest('/status', { token: tokenUserB });
    assert.equal(statusB.status, HTTP_STATUS.OK);
    assert.equal(statusB.body.data.completed, false);
    assert.deepEqual(statusB.body.data.completedSteps, []);
    assert.equal(statusB.body.data.summary.subjectsCount, 0);

    // User B tries to spoof user_id = 101 in request body — must write ONLY to User B (202)
    const spoofAttempt = await apiRequest('/academic-profile', {
      method: 'PUT',
      token: tokenUserB,
      body: {
        user_id: 101,
        userId: 101,
        education_level: 'graduate',
        institution: 'NUST Islamabad',
        program: 'M.S. Artificial Intelligence',
        semester: 'spring',
        academic_period: 'Jan 2027 - May 2027',
      },
    });
    assert.equal(spoofAttempt.status, HTTP_STATUS.OK);
    assert.equal(spoofAttempt.body.data.profile.institution, 'NUST Islamabad');

    // Verify User A's academic profile was NOT altered
    const profileA = await apiRequest('/academic-profile', { token: tokenUserA });
    assert.equal(profileA.body.data.profile.institution, 'FAST National University');
  });

  it('returns sanitized 503 SERVICE_UNAVAILABLE on database connectivity failure without leaking SQL', async () => {
    const failingRepo = {
      async findUserAndProfile() {
        const err = new Error('connect ECONNREFUSED 127.0.0.1:3306 SELECT * FROM user_profiles');
        err.code = 'ECONNREFUSED';
        throw err;
      },
    };

    const failingService = createOnboardingService({
      repository: failingRepo,
      transactionRunner: async (work) => work(null),
    });

    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/onboarding',
      createOnboardingRouter({
        controller: createOnboardingController({ service: failingService }),
      })
    );
    app.use(errorHandler);

    const tempServer = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = tempServer.address();
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/onboarding/status`, {
        headers: { Authorization: `Bearer ${tokenUserA}` },
      });
      const body = await response.json();
      assert.equal(response.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
      assert.equal(body.success, false);
      assert.equal(body.code, ERROR_CODES.SERVICE_UNAVAILABLE);
      assert.ok(!JSON.stringify(body).includes('SELECT * FROM user_profiles'));
    } finally {
      await new Promise((resolve) => tempServer.close(resolve));
    }
  });
});
