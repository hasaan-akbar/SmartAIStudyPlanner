import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  hydrateScheduleFromAvailabilityPayload,
  normalizeUnavailableExceptions,
  serializeScheduleToAvailabilityPayload,
  serializeUnavailableExceptions,
} from '../validations/availabilityValidation.js';

const AVAILABILITY_DRAFT_KEY = 'sasp_weekly_availability_draft_v1';
const AVAILABILITY_TIME_FORMAT_KEY = 'sasp_availability_time_format_v1';

export const AVAILABILITY_INVALIDATE_EVENT = 'sasp:availability-invalidate';

export function emitAvailabilityInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AVAILABILITY_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

export const availabilityDraftStorage = {
  read() {
    try {
      const raw = window.sessionStorage.getItem(AVAILABILITY_DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length === 7 ? parsed : null;
    } catch {
      return null;
    }
  },

  save(schedule) {
    try {
      window.sessionStorage.setItem(AVAILABILITY_DRAFT_KEY, JSON.stringify(schedule));
    } catch {
      // Ignore storage access errors in restricted environments
    }
  },

  clear() {
    try {
      window.sessionStorage.removeItem(AVAILABILITY_DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
  },

  readTimeFormat() {
    try {
      const saved = window.localStorage.getItem(AVAILABILITY_TIME_FORMAT_KEY);
      return saved === '12h' ? '12h' : '24h';
    } catch {
      return '24h';
    }
  },

  saveTimeFormat(format) {
    try {
      window.localStorage.setItem(AVAILABILITY_TIME_FORMAT_KEY, format === '12h' ? '12h' : '24h');
    } catch {
      // Ignore storage access errors
    }
  },
};

/**
 * Shared availability API boundary aligned with SRS §11 (`availability_rules`) & §12.2:
 * - GET /api/v1/availability/rules
 * - PUT /api/v1/availability/rules
 * - GET /api/v1/availability/exceptions (optional companion endpoint)
 */
export const availabilityService = {
  async fetchRules({ signal } = {}) {
    try {
      const response = await httpClient.get('/availability/rules', { signal });
      const payload = response.data?.data ?? response.data ?? null;
      return hydrateScheduleFromAvailabilityPayload(payload);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Availability request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'availability');
    }
  },

  async fetchWorkspaceAvailability({ signal } = {}) {
    try {
      const rulesResponse = await httpClient.get('/availability/rules', { signal });
      const payload = rulesResponse.data?.data ?? rulesResponse.data ?? null;
      const schedule = hydrateScheduleFromAvailabilityPayload(payload);
      let exceptions = normalizeUnavailableExceptions(payload);

      if (exceptions.length === 0) {
        try {
          const exRes = await httpClient.get('/availability/exceptions', { signal });
          const exPayload = exRes.data?.data ?? exRes.data ?? null;
          exceptions = normalizeUnavailableExceptions(exPayload);
        } catch (exErr) {
          if (isCanceledError(exErr)) throw exErr;
          // Companion endpoint may be omitted when exceptions are embedded in /availability/rules
        }
      }

      const rawFormat = payload?.time_format ?? payload?.timeFormat;
      const timeFormat =
        rawFormat === '12h' || rawFormat === '24h'
          ? rawFormat
          : availabilityDraftStorage.readTimeFormat();

      return {
        schedule,
        exceptions,
        timeFormat,
        timezone: payload?.timezone || null,
      };
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Availability request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'availability');
    }
  },

  async saveRules(schedule, { exceptions, timeFormat } = {}) {
    try {
      const serialized = serializeScheduleToAvailabilityPayload(schedule);
      const timezone =
        typeof Intl !== 'undefined'
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : 'UTC';

      const body = {
        ...serialized,
        timezone,
        ...(Array.isArray(exceptions)
          ? { exceptions: serializeUnavailableExceptions(exceptions) }
          : {}),
        ...(timeFormat ? { time_format: timeFormat } : {}),
      };

      const response = await httpClient.put('/availability/rules', body);

      emitAvailabilityInvalidate();
      return response.data?.data ?? response.data ?? { saved: true };
    } catch (error) {
      throw normalizeApiError(error, 'availability');
    }
  },
};
