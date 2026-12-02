import { ERROR_CODES } from '../constants/errorCodes.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Centralized request validation middleware (NFR-SEC-03, SRS §12.1).
 *
 * Express v5 compatibility: `req.query` is a getter-only property in Express 5,
 * so validated inputs are stored on `req.validated` without mutating `req.query`.
 *
 * A schema object may provide `body`, `params`, and/or `query` functions returning:
 * - Either a plain field-error map `{ fieldName: 'Error message' }`
 * - Or `{ errors: { ... }, value?: ... }`
 *
 * @param {{ body?: Function, params?: Function, query?: Function }} schema
 * @returns {import('express').RequestHandler}
 */
export function validateRequest(schema = {}) {
  return function validateRequestMiddleware(req, _res, next) {
    const fieldErrors = {};
    const validated = {
      body: req.body,
      params: req.params,
      query: req.query,
    };

    const segments = [
      ['params', req.params || {}],
      ['query', req.query || {}],
      ['body', req.body || {}],
    ];

    for (const [segment, input] of segments) {
      const validator = schema[segment];
      if (typeof validator !== 'function') continue;

      const result = validator(input, req);
      if (!result || typeof result !== 'object') continue;

      if ('errors' in result && typeof result.errors === 'object') {
        Object.assign(fieldErrors, result.errors);
        if ('value' in result) {
          validated[segment] = result.value;
        }
      } else {
        Object.assign(fieldErrors, result);
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      return next(
        ApiError.badRequest(
          'Request validation failed. Please review the highlighted fields.',
          fieldErrors,
          ERROR_CODES.VALIDATION_ERROR
        )
      );
    }

    req.validated = validated;
    return next();
  };
}

export default validateRequest;
