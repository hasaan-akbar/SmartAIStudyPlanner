import { env } from '../config/environment.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

/**
 * Centralized 4-argument Express error handler (SRS §12.1, NFR-OBS-01).
 *
 * Produces the canonical top-level error JSON contract expected by
 * Client/src/services/api/errorNormalizer.js:
 * { success: false, code, message, details, requestId, retryAfterSeconds? }
 */
export function errorHandler(err, req, res, _next) {
  const requestId = req.requestId || res.locals?.requestId || null;

  let statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR;
  let code = ERROR_CODES.INTERNAL_SERVER_ERROR;
  let message = 'An unexpected server error occurred.';
  let details = {};
  let retryAfterSeconds;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details || {};
    retryAfterSeconds = err.retryAfterSeconds;
  } else if (err?.type === 'entity.parse.failed') {
    statusCode = HTTP_STATUS.BAD_REQUEST;
    code = ERROR_CODES.BAD_REQUEST;
    message = 'Malformed JSON request payload.';
  } else if (err?.type === 'entity.too.large') {
    statusCode = HTTP_STATUS.PAYLOAD_TOO_LARGE;
    code = ERROR_CODES.PAYLOAD_TOO_LARGE;
    message = 'Request payload exceeds the maximum permitted size.';
  } else if (typeof err?.message === 'string' && err.message.includes('CORS policy')) {
    statusCode = HTTP_STATUS.FORBIDDEN;
    code = ERROR_CODES.FORBIDDEN;
    message = 'Cross-origin request blocked by CORS policy.';
  } else if (
    ['ECONNREFUSED', 'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR', 'ER_CON_COUNT_ERROR'].includes(
      err?.code
    )
  ) {
    statusCode = HTTP_STATUS.SERVICE_UNAVAILABLE;
    code = ERROR_CODES.SERVICE_UNAVAILABLE;
    message = 'Database service is temporarily unavailable. Please try again shortly.';
  } else if (err?.code === 'ER_DUP_ENTRY') {
    statusCode = HTTP_STATUS.CONFLICT;
    code = ERROR_CODES.CONFLICT;
    message = 'A conflicting record already exists.';
  }

  const logMeta = {
    requestId,
    method: req.method,
    path: req.originalUrl || req.url,
    statusCode,
    code,
    userId: req.user?.id ?? null,
  };

  if (statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    logger.error(err?.message || message, {
      ...logMeta,
      ...(env.isProduction ? {} : { stack: err?.stack }),
    });
  } else {
    logger.warn(message, logMeta);
  }

  const responsePayload = {
    success: false,
    code,
    message:
      env.isProduction && statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR && !(err instanceof ApiError)
        ? 'An unexpected server error occurred.'
        : message,
    details: details && typeof details === 'object' && !Array.isArray(details) ? details : {},
    requestId,
  };

  if (retryAfterSeconds !== undefined) {
    responsePayload.retryAfterSeconds = retryAfterSeconds;
  }

  return res.status(statusCode).json(responsePayload);
}

export default errorHandler;
