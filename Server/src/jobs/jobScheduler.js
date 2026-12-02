import { env } from '../config/environment.js';
import { logger } from '../utils/logger.js';

/**
 * Lightweight background job scheduler registry (STRUCTURE_DECISIONS.md §1C).
 *
 * Background jobs remain opt-in (`ENABLE_BACKGROUND_JOBS=true`) so local tests
 * and request-time evaluation modes never spawn unexpected timers.
 */
class JobScheduler {
  constructor() {
    this.jobs = new Map();
    this.started = false;
  }

  /**
   * Registers a named periodic job.
   * @param {{ name: string, intervalMs: number, handler: () => Promise<void> }} job
   */
  register(job) {
    if (!job?.name || typeof job.handler !== 'function') {
      throw new Error('Job registration requires a valid name and async handler.');
    }
    this.jobs.set(job.name, {
      ...job,
      timer: null,
      running: false,
      lastRunAt: null,
      lastError: null,
    });
  }

  startAll() {
    if (!env.jobs.enabled) {
      logger.info('Background job scheduler is disabled by configuration (ENABLE_BACKGROUND_JOBS=false)');
      return;
    }
    if (this.started) return;
    this.started = true;

    for (const job of this.jobs.values()) {
      job.timer = setInterval(async () => {
        if (job.running) return;
        job.running = true;
        try {
          await job.handler();
          job.lastRunAt = new Date().toISOString();
          job.lastError = null;
        } catch (error) {
          job.lastError = error?.message || 'Unknown job failure';
          logger.error('Background job execution failed', {
            jobName: job.name,
            error: job.lastError,
          });
        } finally {
          job.running = false;
        }
      }, job.intervalMs);

      if (typeof job.timer.unref === 'function') {
        job.timer.unref();
      }
    }

    logger.info('Background job scheduler started', {
      registeredJobs: Array.from(this.jobs.keys()),
    });
  }

  stopAll() {
    for (const job of this.jobs.values()) {
      if (job.timer) {
        clearInterval(job.timer);
        job.timer = null;
      }
    }
    this.started = false;
  }

  getStatus() {
    return Array.from(this.jobs.values()).map((job) => ({
      name: job.name,
      intervalMs: job.intervalMs,
      running: job.running,
      lastRunAt: job.lastRunAt,
      lastError: job.lastError,
    }));
  }
}

export const jobScheduler = new JobScheduler();

export default jobScheduler;
