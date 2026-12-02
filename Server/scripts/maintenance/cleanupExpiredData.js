import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { closePool } from '../../src/database/connection.js';
import { logger } from '../../src/utils/logger.js';

/**
 * Maintenance script for pruning expired single-use tokens, revoked refresh sessions,
 * and expired export archives while preserving financial and audit records (BR-14, BR-15).
 *
 * Defaults to `--dry-run` mode so it never performs destructive deletions unintentionally.
 * @param {{ dryRun?: boolean }} [options]
 */
export async function cleanupExpiredData({ dryRun = true } = {}) {
  const targetTables = [
    'email_verification_tokens (expires_at < UTC_TIMESTAMP())',
    'password_reset_tokens (expires_at < UTC_TIMESTAMP())',
    'user_sessions (expires_at < UTC_TIMESTAMP() OR revoked_at IS NOT NULL)',
  ];

  logger.info('Expired data cleanup task initialized', {
    dryRun,
    targetTables,
    retainedTables: ['payments', 'invoices', 'subscriptions', 'admin_audit_logs'],
  });

  if (dryRun) {
    return { dryRun: true, deletedCounts: {} };
  }

  // TODO(phase-maintenance): Execute parameterized cleanup DELETE statements in bounded batches.
  throw new Error('Live cleanup execution is awaiting database schema deployment.');
}

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const dryRun = !process.argv.includes('--apply');
  cleanupExpiredData({ dryRun })
    .then(async () => {
      await closePool();
    })
    .catch(async (error) => {
      logger.error('Expired data cleanup failed', { error: error?.message });
      await closePool();
      process.exit(1);
    });
}

export default cleanupExpiredData;
