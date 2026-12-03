import path from 'node:path';
import { pathToFileURL } from 'node:url';
import app from './app.js';
import { env, validateEnvironment } from './config/environment.js';
import { closePool, verifyDatabaseConnection } from './database/connection.js';
import { jobScheduler } from './jobs/jobScheduler.js';
import { reminderJob } from './jobs/reminder.job.js';
import { studyPlanMaintenanceJob } from './jobs/studyPlanMaintenance.job.js';
import { subscriptionExpiryJob } from './jobs/subscriptionExpiry.job.js';
import { logger } from './utils/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

/**
 * HTTP server bootstrap and graceful shutdown lifecycle for Smart AI Study Planner.
 *
 * @param {{
 *   port?: number,
 *   host?: string,
 *   registerSignalHandlers?: boolean,
 *   verifyDbOnStart?: boolean,
 *   requireRuntimeSecrets?: boolean
 * }} [options]
 * @returns {Promise<{ server: import('node:http').Server, shutdown: (signal?: string) => Promise<void> }>}
 */
export async function startServer({
  port = env.port,
  host,
  registerSignalHandlers = true,
  verifyDbOnStart = env.db.verifyOnStart,
  requireRuntimeSecrets = env.isProduction,
} = {}) {
  const envCheck = validateEnvironment({ requireRuntimeSecrets });
  if (!envCheck.valid) {
    logger.error('Invalid or incomplete environment configuration; aborting server startup.', {
      missing: envCheck.missing,
      errors: envCheck.errors,
    });
    const configError = new Error(
      `Invalid environment configuration: ${envCheck.errors.join(' ')}`
    );
    configError.code = 'INVALID_ENVIRONMENT';
    throw configError;
  }

  if (envCheck.warnings.length > 0) {
    logger.warn('Server starting with placeholder/unconfigured development environment values.', {
      warningCount: envCheck.warnings.length,
    });
  }

  if (verifyDbOnStart) {
    const dbStatus = await verifyDatabaseConnection();
    if (!dbStatus.connected) {
      logger.warn('MySQL startup verification failed; server starting in degraded DB state.', {
        host: dbStatus.host,
        port: dbStatus.port,
        database: dbStatus.database,
        error: dbStatus.error,
      });
    } else {
      logger.info('MySQL startup connectivity verified.', {
        host: dbStatus.host,
        port: dbStatus.port,
        database: dbStatus.database,
        latencyMs: dbStatus.latencyMs,
      });
    }
  }

  jobScheduler.register(reminderJob);
  jobScheduler.register(subscriptionExpiryJob);
  jobScheduler.register(studyPlanMaintenanceJob);
  jobScheduler.startAll();

  const server = await new Promise((resolve, reject) => {
    const onError = (error) => {
      logger.error('HTTP server failed to bind', {
        port,
        code: error?.code,
        message: error?.message,
      });
      reject(error);
    };

    const instance = host
      ? app.listen(port, host, () => {
          instance.off('error', onError);
          resolve(instance);
        })
      : app.listen(port, () => {
          instance.off('error', onError);
          resolve(instance);
        });

    instance.once('error', onError);
  });

  const address = server.address();
  const boundPort = typeof address === 'object' && address ? address.port : port;

  logger.info('Smart AI Study Planner API server listening', {
    port: boundPort,
    environment: env.nodeEnv,
    apiPrefix: env.apiPrefix,
  });

  let shuttingDown = false;

  const shutdown = async (signal = 'MANUAL') => {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info('Shutdown signal received; closing server gracefully', { signal });
    jobScheduler.stopAll();

    const forceTimer = setTimeout(() => {
      logger.error('Graceful shutdown timed out; forcing process exit.', { signal });
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);

    if (typeof forceTimer.unref === 'function') {
      forceTimer.unref();
    }

    try {
      await new Promise((resolve, reject) => {
        server.close((closeError) => {
          if (closeError) reject(closeError);
          else resolve();
        });
      });
      await closePool();
      clearTimeout(forceTimer);
      logger.info('HTTP server and database pool closed cleanly', { signal });
    } catch (error) {
      clearTimeout(forceTimer);
      logger.error('Error during graceful shutdown', {
        signal,
        error: error?.message,
      });
      throw error;
    }
  };

  if (registerSignalHandlers) {
    const handleSignal = (signal) => {
      shutdown(signal)
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
    };

    process.once('SIGINT', () => handleSignal('SIGINT'));
    process.once('SIGTERM', () => handleSignal('SIGTERM'));
  }

  return { server, shutdown };
}

// Start the server only when executed directly (not when imported by test harnesses)
const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  startServer().catch(() => {
    process.exit(1);
  });
}

export default startServer;
