import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { normalizeAdminUserDetail } from '../validations/adminUserDetailUtils.js';
import {
  ADMIN_USERS_PAGE_SIZE,
  normalizeAdminUserRecord,
  normalizeAdminUsersResponse,
} from '../validations/adminUsersUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Admin User Management API adapter (Screen 56):
 * - GET  /api/v1/admin/users?page=1&page_size=10&search=...&status=...&subscription=...
 * - POST /api/v1/admin/users/:userId/suspend   (audited on backend)
 * - POST /api/v1/admin/users/:userId/reactivate (audited on backend)
 */
export const adminUsersService = {
  async fetchUsers({
    page = 1,
    pageSize = ADMIN_USERS_PAGE_SIZE,
    search = '',
    status = 'all',
    subscription = 'all',
    signal,
  } = {}) {
    try {
      const params = {
        page,
        page_size: pageSize,
      };
      const trimmedSearch = String(search ?? '').trim();
      if (trimmedSearch) params.search = trimmedSearch;
      if (status && status !== 'all') params.status = status;
      if (subscription && subscription !== 'all') params.subscription = subscription;

      const response = await httpClient.get('/admin/users', {
        params,
        signal,
      });
      return normalizeAdminUsersResponse(response.data, {
        requestedPage: page,
        requestedPageSize: pageSize,
      });
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Admin users request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async fetchUserDetail(userId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/admin/users/${encodeURIComponent(String(userId))}`,
        { signal }
      );
      return normalizeAdminUserDetail(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Admin user detail request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async updateUserAccountStatus({ userId, actionType, reason = '', category = '', reference = '' }) {
    try {
      const endpoint =
        actionType === 'suspend'
          ? `/admin/users/${encodeURIComponent(String(userId))}/suspend`
          : `/admin/users/${encodeURIComponent(String(userId))}/reactivate`;

      const payload = {};
      if (reason && reason.trim()) {
        payload.reason = reason.trim();
      }
      if (category && category.trim()) {
        payload.category = category.trim();
      }
      if (reference && reference.trim()) {
        payload.reference = reference.trim();
      }

      const response = await httpClient.post(endpoint, payload);
      const root = response.data?.data ?? response.data ?? {};
      const updatedUser = normalizeAdminUserRecord(root.user ?? root);
      const auditLogId = String(root.audit_log_id ?? root.auditLogId ?? '').trim() || null;

      return {
        user: updatedUser,
        auditLogId,
      };
    } catch (error) {
      throw normalizeApiError(error, 'admin');
    }
  },
};
