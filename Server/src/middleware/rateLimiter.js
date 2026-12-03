import { securityConfig } from '../config/security.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * In-memory fixed-window rate limiter factory (FR-AUTH-07, NFR-SEC-03).
 *
 * NOTE: Suitable for single-instance development and initial verification.
 * For horizontally scaled production deployments, back this middleware with
 * a shared store (e.g., Redis or MySQL rate-limit buckets) or `express-rate-limit`.
 *
 * @param {{ windowMs?: number, maxRequests?: number, keyPrefix?: string, message?: string }} [options]
 */
export function createRateLimiter({
  windowMs = securityConfig.rateLimit.globalWindowMs,
  maxRequests = securityConfig.rateLimit.globalMaxRequests,
  keyPrefix = 'global',
  message = 'Too many requests. Please wait a moment before trying again.',
} = {}) {
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    if (buckets.size > 1000) {
      for (const [key, entry] of buckets.entries()) {
        if (now >= entry.resetAt) buckets.delete(key);
      }
    }
    const clientKey = `${keyPrefix}:${req.user?.id || req.ip || 'unknown'}`;
    const existing = buckets.get(clientKey);

    if (!existing || now >= existing.resetAt) {
      buckets.set(clientKey, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      return next();
    }

    existing.count += 1;
    const remaining = Math.max(0, maxRequests - existing.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (existing.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));

      const error = new ApiError(HTTP_STATUS.TOO_MANY_REQUESTS, message, {
        code: ERROR_CODES.RATE_LIMITED,
        details: { retryAfterSeconds },
      });
      error.retryAfterSeconds = retryAfterSeconds;
      return next(error);
    }

    return next();
  };
}

export const globalRateLimiter = createRateLimiter({
  windowMs: securityConfig.rateLimit.globalWindowMs,
  maxRequests: securityConfig.rateLimit.globalMaxRequests,
  keyPrefix: 'global',
});

export const authRateLimiter = createRateLimiter({
  windowMs: securityConfig.rateLimit.authWindowMs,
  maxRequests: securityConfig.rateLimit.authMaxRequests,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please wait before trying again.',
});

export const aiRateLimiter = createRateLimiter({
  windowMs: securityConfig.rateLimit.aiWindowMs,
  maxRequests: securityConfig.rateLimit.aiMaxRequests,
  keyPrefix: 'ai',
  message: 'AI request rate limit exceeded. Please wait briefly before retrying.',
});

export default {
  createRateLimiter,
  globalRateLimiter,
  authRateLimiter,
  aiRateLimiter,
};
