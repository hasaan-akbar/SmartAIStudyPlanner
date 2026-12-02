import { HTTP_STATUS } from '../constants/httpStatus.js';

/**
 * Standardized API success envelope builder.
 * Shape: { success: true, message, data, meta?, requestId? }
 */
export class ApiResponse {
  /**
   * @param {object} options
   * @param {unknown} [options.data]
   * @param {string} [options.message]
   * @param {Record<string, unknown> | null} [options.meta]
   * @param {string | null} [options.requestId]
   */
  constructor({ data = null, message = 'Success', meta = null, requestId = null } = {}) {
    this.success = true;
    this.message = message;
    this.data = data;
    if (meta !== null && meta !== undefined) {
      this.meta = meta;
    }
    if (requestId) {
      this.requestId = requestId;
    }
  }

  static ok(res, data = null, message = 'Success', meta = null) {
    return sendApiResponse(res, HTTP_STATUS.OK, { data, message, meta });
  }

  static created(res, data = null, message = 'Resource created', meta = null) {
    return sendApiResponse(res, HTTP_STATUS.CREATED, { data, message, meta });
  }

  static accepted(res, data = null, message = 'Request accepted', meta = null) {
    return sendApiResponse(res, HTTP_STATUS.ACCEPTED, { data, message, meta });
  }

  static noContent(res) {
    return res.status(HTTP_STATUS.NO_CONTENT).send();
  }
}

/**
 * Sends a structured ApiResponse JSON payload with requestId correlation.
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {{ data?: unknown, message?: string, meta?: Record<string, unknown> | null }} options
 */
export function sendApiResponse(res, statusCode = HTTP_STATUS.OK, { data = null, message = 'Success', meta = null } = {}) {
  const requestId = res.locals?.requestId || res.getHeader?.('x-request-id') || null;
  const payload = new ApiResponse({ data, message, meta, requestId });
  return res.status(statusCode).json(payload);
}

export default ApiResponse;
