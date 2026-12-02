import { Router } from 'express';
import { env } from '../config/environment.js';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { checkDatabaseHealth } from '../database/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

/**
 * Application liveness & optional database readiness probe (SRS §18).
 * Passing `?includeDb=true` runs a lightweight `SELECT 1` connectivity check.
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeDb = String(req.query.includeDb || '').toLowerCase() === 'true';
    const dbHealth = includeDb ? await checkDatabaseHealth() : null;

    const status = includeDb && !dbHealth?.connected ? 'degraded' : 'ok';
    const statusCode = status === 'ok' ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE;

    return res.status(statusCode).json(
      new ApiResponse({
        message: status === 'ok' ? 'Service is healthy.' : 'Service is running in degraded mode.',
        data: {
          status,
          service: 'smart-ai-study-planner-api',
          environment: env.nodeEnv,
          uptimeSeconds: Math.round(process.uptime()),
          timestamp: new Date().toISOString(),
          ...(dbHealth ? { database: dbHealth } : {}),
        },
        requestId: res.locals?.requestId || null,
      })
    );
  })
);

export default router;
