import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ERROR_CODES } from '../constants/errorCodes.js';

/**
 * Operational API error class aligned with SRS §12.1 error contract:
 * { success: false, code, message, details, requestId }
 */
export class ApiError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} message
   * @param {object} [options]
   * @param {string} [options.code]
   * @param {Record<string, unknown>} [options.details]
   * @param {boolean} [options.isOperational]
   */
  constructor(
    statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR,
    message = 'Internal server error',
    { code = ERROR_CODES.INTERNAL_SERVER_ERROR, details = {}, isOperational = true } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details && typeof details === 'object' ? details : {};
    this.isOperational = isOperational;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  static badRequest(message = 'Invalid request parameters', details = {}, code = ERROR_CODES.VALIDATION_ERROR) {
    return new ApiError(HTTP_STATUS.BAD_REQUEST, message, { code, details });
  }

  static unauthorized(message = 'Authentication required', code = ERROR_CODES.UNAUTHORIZED, details = {}) {
    return new ApiError(HTTP_STATUS.UNAUTHORIZED, message, { code, details });
  }

  static forbidden(message = 'Access denied', code = ERROR_CODES.FORBIDDEN, details = {}) {
    return new ApiError(HTTP_STATUS.FORBIDDEN, message, { code, details });
  }

  static notFound(message = 'Requested resource was not found', code = ERROR_CODES.RESOURCE_NOT_FOUND, details = {}) {
    return new ApiError(HTTP_STATUS.NOT_FOUND, message, { code, details });
  }

  static conflict(message = 'Resource conflict detected', code = ERROR_CODES.CONFLICT, details = {}) {
    return new ApiError(HTTP_STATUS.CONFLICT, message, { code, details });
  }

  static tooManyRequests(message = 'Too many requests. Please try again later.', details = {}) {
    return new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, message, {
      code: ERROR_CODES.RATE_LIMITED,
      details,
    });
  }

  static notImplemented(
    message = 'This endpoint is structurally initialized and awaiting full business implementation.',
    details = {}
  ) {
    return new ApiError(HTTP_STATUS.NOT_IMPLEMENTED, message, {
      code: ERROR_CODES.NOT_IMPLEMENTED,
      details,
    });
  }

  static serviceUnavailable(
    message = 'Service temporarily unavailable',
    code = ERROR_CODES.SERVICE_UNAVAILABLE,
    details = {}
  ) {
    return new ApiError(HTTP_STATUS.SERVICE_UNAVAILABLE, message, { code, details });
  }

  static internal(message = 'An unexpected server error occurred', details = {}) {
    return new ApiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, message, {
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      details,
      isOperational: false,
    });
  }
}

export default ApiError;
