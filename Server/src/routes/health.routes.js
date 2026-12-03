import { Router } from 'express';
import { env } from '../config/environment.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { checkDatabaseHealth } from '../database/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

/**
 * Builds the standard health check payload.
 * @param {{ connected: boolean, latencyMs: number, error?: string } | null} dbHealth
 */
function buildHealthPayload(dbHealth, requestId) {
  const isDegraded = Boolean(dbHealth && !dbHealth.connected);
  const status = isDegraded ? 'degraded' : 'ok';
  const statusCode = isDegraded ? HTTP_STATUS.SERVICE_UNAVAILABLE : HTTP_STATUS.OK;

  const payload = {
    success: !isDegraded,
    message: isDegraded ? 'Service is running in degraded mode.' : 'Service is healthy.',
    data: {
      status,
      service: 'smart-ai-study-planner-api',
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      ...(dbHealth ? { database: dbHealth } : {}),
    },
    ...(requestId ? { requestId } : {}),
  };

  return {
    statusCode,
    body: isDegraded ? payload : new ApiResponse({ ...payload, requestId }),
  };
}

/**
 * Application liveness & optional database readiness probe (SRS §18).
 * Passing `?includeDb=true` runs a lightweight `SELECT 1` connectivity check.
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeDb = String(req.query.includeDb || '').toLowerCase() === 'true';
    const dbHealth = includeDb ? await checkDatabaseHealth() : null;
    const { statusCode, body } = buildHealthPayload(dbHealth, res.locals?.requestId || null);

    return res.status(statusCode).json(body);
  })
);

/**
 * Dedicated database readiness probe (`GET /health/ready`, `GET /api/v1/health/ready`).
 * Always checks MySQL connectivity via `SELECT 1` without exposing credentials.
 */
router.get(
  '/ready',
  asyncHandler(async (_req, res) => {
    const dbHealth = await checkDatabaseHealth();
    const { statusCode, body } = buildHealthPayload(dbHealth, res.locals?.requestId || null);

    return res.status(statusCode).json(body);
  })
);

export default router;
