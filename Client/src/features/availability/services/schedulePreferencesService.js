import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  normalizeSchedulePreferences,
  serializeSchedulePreferences,
} from '../validations/schedulePreferencesValidation.js';

const SCHEDULE_PREFS_DRAFT_KEY = 'sasp_schedule_preferences_draft_v1';

export const SCHEDULE_PREFERENCES_INVALIDATE_EVENT = 'sasp:schedule-preferences-invalidate';

export function emitSchedulePreferencesInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SCHEDULE_PREFERENCES_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

export const schedulePreferencesStorage = {
  read() {
    try {
      const raw = window.sessionStorage.getItem(SCHEDULE_PREFS_DRAFT_KEY);
      if (!raw) return null;
      return normalizeSchedulePreferences(JSON.parse(raw));
    } catch {
      return null;
    }
  },

  save(prefs) {
    try {
      window.sessionStorage.setItem(
        SCHEDULE_PREFS_DRAFT_KEY,
        JSON.stringify(serializeSchedulePreferences(prefs))
      );
    } catch {
      // Ignore storage restrictions
    }
  },
};

/**
 * Centralized Schedule Preferences API boundary (SRS §12.2):
 * - GET   /api/v1/users/me/preferences
 * - PATCH /api/v1/users/me/preferences
 * Kept strictly separate from weekly availability rules (/api/v1/availability/rules).
 */
export const schedulePreferencesService = {
  async fetchPreferences({ signal } = {}) {
    try {
      const response = await httpClient.get('/users/me/preferences', { signal });
      const payload = response.data?.data ?? response.data ?? null;
      return normalizeSchedulePreferences(payload);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Schedule preferences request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'schedulePreferences');
    }
  },

  async updatePreferences(prefs) {
    try {
      const serialized = serializeSchedulePreferences(prefs);
      const response = await httpClient.patch('/users/me/preferences', serialized);
      const payload = response.data?.data ?? response.data ?? null;
      emitSchedulePreferencesInvalidate();
      return normalizeSchedulePreferences(payload) || prefs;
    } catch (error) {
      throw normalizeApiError(error, 'schedulePreferences');
    }
  },
};
