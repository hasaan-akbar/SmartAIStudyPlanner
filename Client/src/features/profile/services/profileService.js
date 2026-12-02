import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  normalizeProfileResponse,
  serializeProfileUpdatePayload,
} from '../validations/profileValidation.js';

export const PROFILE_INVALIDATE_EVENT = 'sasp:profile-invalidate';

export function emitProfileInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PROFILE_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Centralized Student Profile API client (SRS §12.2):
 * - GET    /api/v1/users/me/profile
 * - PUT    /api/v1/users/me/profile
 * - POST   /api/v1/users/me/avatar
 * - DELETE /api/v1/users/me/avatar
 */
export const profileService = {
  async fetchProfile({ signal } = {}) {
    try {
      const response = await httpClient.get('/users/me/profile', { signal });
      return normalizeProfileResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Profile request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'profile');
    }
  },

  async updateProfile(values) {
    try {
      const payload = serializeProfileUpdatePayload(values);
      const response = await httpClient.put('/users/me/profile', payload);
      emitProfileInvalidate();
      return normalizeProfileResponse(response.data);
    } catch (error) {
      throw normalizeApiError(error, 'profile');
    }
  },

  async uploadAvatar(file) {
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const response = await httpClient.post('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const root = response.data?.data ?? response.data ?? {};
      const avatarUrl = String(root.avatar_url ?? root.avatarUrl ?? '').trim() || null;
      emitProfileInvalidate();
      return { avatarUrl };
    } catch (error) {
      throw normalizeApiError(error, 'profile');
    }
  },

  async removeAvatar() {
    try {
      await httpClient.delete('/users/me/avatar');
      emitProfileInvalidate();
      return { avatarUrl: null };
    } catch (error) {
      throw normalizeApiError(error, 'profile');
    }
  },
};
