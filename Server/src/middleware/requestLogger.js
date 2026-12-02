import crypto from 'node:crypto';
import { loggerConfig } from '../config/logger.js';
import { logger } from '../utils/logger.js';

/**
 * Correlates every incoming request with a unique `X-Request-Id` header and emits
 * structured completion logs without exposing sensitive headers or body fields (NFR-OBS-01).
 */
export function requestLogger(req, res, next) {
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim().length > 0 && incomingId.trim().length <= 128
      ? incomingId.trim()
      : crypto.randomUUID();

  req.requestId = requestId;
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    if (!loggerConfig.logHttpRequests) return;
    const elapsedNs = process.hrtime.bigint() - startedAt;
    const durationMs = Number(elapsedNs) / 1_000_000;

    logger.info('HTTP request completed', {
      requestId,
      method: req.method,
      path: req.originalUrl || req.url,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      ip: req.ip,
      userId: req.user?.id ?? null,
    });
  });

  next();
}

export default requestLogger;
