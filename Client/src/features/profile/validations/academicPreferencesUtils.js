/**
 * Validation & period parsing helpers for Academic Preferences (`/settings/academic`).
 * Aligns with Stitch reference `academic_preferences/code.html` and existing backend contracts:
 * - `GET/PUT /api/v1/onboarding/academic-profile`
 * - `GET/PATCH /api/v1/users/me/preferences`
 * - `GET /api/v1/subjects`
 */

import { detectLocalTimezone } from '../../availability/validations/schedulePreferencesValidation.js';

export const ACADEMIC_SEMESTER_OPTIONS = [
  'Fall 2026',
  'Winter 2027',
  'Spring 2027',
  'Summer 2027',
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
];

export const ACADEMIC_SESSION_LENGTH_OPTIONS = [
  { value: 45, label: '45 minutes' },
  { value: 60, label: '60 minutes' },
  { value: 90, label: '90 minutes' },
  { value: 120, label: '120 minutes' },
];

export const ACADEMIC_HORIZON_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
];

export const ACADEMIC_PRIORITY_WEIGHTING_OPTIONS = [
  { value: 'exam-first', label: 'Exam-First (Boost upcoming exams)' },
  { value: 'difficulty-first', label: 'Difficulty-First (Prioritize Hard subjects)' },
  { value: 'balanced', label: 'Balanced (Equal weekly target weight)' },
  { value: 'deadline-first', label: 'Deadline-First (Earliest due dates first)' },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Attempts to extract ISO YYYY-MM-DD start/end dates from an `academicPeriod` string
 * (e.g. "2026-09-02 to 2026-12-18" or "2026-09-02 – 2026-12-18").
 */
export function parseAcademicPeriodDates(academicPeriod = '') {
  const text = String(academicPeriod ?? '').trim();
  const matches = text.match(/\d{4}-\d{2}-\d{2}/g);
  if (matches && matches.length >= 2) {
    return {
      periodStart: matches[0],
      periodEnd: matches[1],
    };
  }
  return {
    periodStart: '',
    periodEnd: '',
  };
}

/**
 * Formats period start and end ISO dates into a canonical `academic_period` string
 * compatible with `PUT /api/v1/onboarding/academic-profile`.
 */
export function formatAcademicPeriodRange(periodStart, periodEnd, fallbackPeriod = '') {
  const start = String(periodStart ?? '').trim();
  const end = String(periodEnd ?? '').trim();
  if (ISO_DATE_RE.test(start) && ISO_DATE_RE.test(end)) {
    return `${start} to ${end}`;
  }
  return String(fallbackPeriod ?? '').trim();
}

export function buildInitialAcademicPreferences({
  academicProfile = null,
  schedulePreferences = null,
} = {}) {
  const parsedDates = parseAcademicPeriodDates(academicProfile?.academicPeriod || '');
  return {
    educationLevel: academicProfile?.educationLevel || 'undergraduate',
    institutionName: academicProfile?.institutionName || '',
    degreeProgram: academicProfile?.degreeProgram || '',
    currentSemester: academicProfile?.currentSemester || 'Fall 2026',
    periodStart: parsedDates.periodStart,
    periodEnd: parsedDates.periodEnd,
    rawAcademicPeriod: academicProfile?.academicPeriod || '',
    weeklyGoalHours: schedulePreferences?.weeklyGoalHours ?? 20,
    dailyCapacityHours: schedulePreferences?.dailyCapacityHours ?? 4.5,
    preferredDurationMinutes:
      [45, 60, 90, 120].includes(Number(schedulePreferences?.preferredDurationMinutes))
        ? Number(schedulePreferences.preferredDurationMinutes)
        : 90,
    defaultHorizonDays: [7, 14, 30].includes(Number(schedulePreferences?.defaultHorizonDays))
      ? Number(schedulePreferences.defaultHorizonDays)
      : 14,
    priorityStrategy: schedulePreferences?.priorityStrategy || 'exam-first',
    timezone: schedulePreferences?.timezone || detectLocalTimezone(),
    subjectPreferences:
      schedulePreferences?.subjectPreferences &&
      typeof schedulePreferences.subjectPreferences === 'object'
        ? { ...schedulePreferences.subjectPreferences }
        : {},
  };
}

/**
 * Validates Academic Preferences inputs before persistence.
 */
export function validateAcademicPreferencesForm(values) {
  const errors = {};
  const institutionName = String(values?.institutionName ?? '').trim();
  const degreeProgram = String(values?.degreeProgram ?? '').trim();
  const periodStart = String(values?.periodStart ?? '').trim();
  const periodEnd = String(values?.periodEnd ?? '').trim();
  const weeklyGoalHours = Number(values?.weeklyGoalHours);
  const dailyCapacityHours = Number(values?.dailyCapacityHours);
  const preferredDurationMinutes = Number(values?.preferredDurationMinutes);

  if (!institutionName || institutionName.length < 2) {
    errors.institutionName = 'Institution name is required.';
  } else if (institutionName.length > 120) {
    errors.institutionName = 'Institution name must be 120 characters or fewer.';
  }

  if (!degreeProgram || degreeProgram.length < 2) {
    errors.degreeProgram = 'Degree or program is required.';
  } else if (degreeProgram.length > 120) {
    errors.degreeProgram = 'Degree or program must be 120 characters or fewer.';
  }

  if (!periodStart || !periodEnd || !ISO_DATE_RE.test(periodStart) || !ISO_DATE_RE.test(periodEnd)) {
    errors.period = 'Please select both period start and end dates.';
  } else if (periodEnd <= periodStart) {
    errors.period = 'End date must be after start date.';
  }

  if (!Number.isFinite(weeklyGoalHours) || weeklyGoalHours < 1 || weeklyGoalHours > 70) {
    errors.weeklyGoalHours = 'Enter 1 to 70 hours.';
  }

  if (!Number.isFinite(dailyCapacityHours) || dailyCapacityHours < 0.5 || dailyCapacityHours > 12) {
    errors.dailyCapacityHours = 'Enter 0.5 to 12 hours.';
  }

  if (![45, 60, 90, 120].includes(preferredDurationMinutes)) {
    errors.preferredDurationMinutes = 'Select a supported session length (45–120 minutes).';
  } else if (
    !errors.dailyCapacityHours &&
    preferredDurationMinutes > dailyCapacityHours * 60
  ) {
    errors.preferredDurationMinutes = `Session length (${preferredDurationMinutes} min) cannot exceed daily capacity (${dailyCapacityHours} hrs).`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
