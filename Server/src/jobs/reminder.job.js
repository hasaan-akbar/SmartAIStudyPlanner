import { logger } from '../utils/logger.js';

/**
 * Scheduled study session, task deadline, and exam reminder dispatch job (FR-NOTIF-01).
 */
export const reminderJob = Object.freeze({
  name: 'reminder.dispatch',
  intervalMs: 5 * 60 * 1000, // Every 5 minutes
  async handler() {
    logger.debug('Reminder dispatch job tick (implementation pending)');
    // TODO(phase-notifications): Query upcoming sessions, tasks, and exams within user
    // reminder lead-time windows and create deduplicated in-app/email notifications.
  },
});

export default reminderJob;
