import path from 'node:path';
import { pathToFileURL } from 'node:url';
import app from './app.js';
import { env, validateEnvironment } from './config/environment.js';
import { closePool } from './database/connection.js';
import { jobScheduler } from './jobs/jobScheduler.js';
import { reminderJob } from './jobs/reminder.job.js';
import { studyPlanMaintenanceJob } from './jobs/studyPlanMaintenance.job.js';
import { subscriptionExpiryJob } from './jobs/subscriptionExpiry.job.js';
import { logger } from './utils/logger.js';

/**
 * HTTP server bootstrap and graceful shutdown lifecycle for Smart AI Study Planner.
 */
export function startServer() {
  const envCheck = validateEnvironment({ requireRuntimeSecrets: env.isProduction });
  if (!envCheck.valid) {
    logger.error('Missing required production environment variables; aborting startup.', {
      missing: envCheck.missing,
    });
    process.exit(1);
  }

  if (envCheck.warnings.length > 0) {
    logger.warn('Server starting with placeholder/unconfigured development environment values.', {
      warningCount: envCheck.warnings.length,
    });
  }

  jobScheduler.register(reminderJob);
  jobScheduler.register(subscriptionExpiryJob);
  jobScheduler.register(studyPlanMaintenanceJob);
  jobScheduler.startAll();

  const server = app.listen(env.port, () => {
    logger.info('Smart AI Study Planner API server listening', {
      port: env.port,
      environment: env.nodeEnv,
      apiPrefix: env.apiPrefix,
    });
  });

  const gracefulShutdown = async (signal) => {
    logger.info('Shutdown signal received; closing server gracefully', { signal });
    jobScheduler.stopAll();

    server.close(async () => {
      try {
        await closePool();
        logger.info('Database pool closed cleanly; exiting process');
        process.exit(0);
      } catch (error) {
        logger.error('Error while closing database pool during shutdown', {
          error: error?.message,
        });
        process.exit(1);
      }
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  return server;
}

// Start the server only when executed directly (not when imported by test harnesses)
const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  startServer();
}

export default startServer;
