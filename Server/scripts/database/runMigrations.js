import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { env } from '../../src/config/environment.js';
import { closePool, getPool } from '../../src/database/connection.js';
import { logger } from '../../src/utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Canonical SQL locations live in root `Database/` (per Database/README.md & STRUCTURE_DECISIONS.md).
 * - `Database/migrations/` stores incremental versioned runtime migrations.
 * - `Database/schema/sql/` stores modular reference DDL definitions.
 */
const MIGRATIONS_DIR = path.resolve(__dirname, '../../../Database/migrations');

/**
 * Lists ordered `.sql` migration scripts in `Database/migrations/`.
 * @returns {Promise<string[]>}
 */
export async function listMigrationFiles() {
  try {
    const entries = await fs.readdir(MIGRATIONS_DIR);
    return entries.filter((name) => name.endsWith('.sql')).sort();
  } catch (error) {
    if (error?.code === 'ENOENT') return [];
    throw error;
  }
}

/**
 * Runs pending SQL migrations (or previews them when `--dry-run` is passed).
 * @param {{ dryRun?: boolean }} [options]
 */
export async function runMigrations({ dryRun = true } = {}) {
  const files = await listMigrationFiles();
  logger.info('Migration runner inspected Database/migrations', {
    migrationsDir: MIGRATIONS_DIR,
    database: env.db.name,
    fileCount: files.length,
    dryRun,
  });

  if (dryRun) {
    logger.info('Dry-run mode active; no SQL statements were executed.', { files });
    return { executed: [], skipped: files, dryRun: true };
  }

  // TODO(phase-db): Create `schema_migrations` tracking table and execute each pending
  // `.sql` migration atomically inside a transaction via `getPool()`.
  void getPool;
  throw new Error('Live migration execution is intentionally gated until Database/migrations/ scripts are approved.');
}

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const dryRun = !process.argv.includes('--apply');
  runMigrations({ dryRun })
    .then(async () => {
      await closePool();
    })
    .catch(async (error) => {
      logger.error('Migration runner failed', { error: error?.message });
      await closePool();
      process.exit(1);
    });
}

export default runMigrations;
