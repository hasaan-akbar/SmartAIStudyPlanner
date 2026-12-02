import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { env } from '../../src/config/environment.js';
import { closePool } from '../../src/database/connection.js';
import { logger } from '../../src/utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SEEDS_DIR = path.resolve(__dirname, '../../../Database/seeds');

/**
 * Lists ordered `.sql` seed scripts in root `Database/seeds/`.
 * @returns {Promise<string[]>}
 */
export async function listSeedFiles() {
  try {
    const entries = await fs.readdir(SEEDS_DIR);
    return entries.filter((name) => name.endsWith('.sql')).sort();
  } catch (error) {
    if (error?.code === 'ENOENT') return [];
    throw error;
  }
}

/**
 * Executes controlled idempotent reference seed scripts (defaults to `--dry-run`).
 * @param {{ dryRun?: boolean }} [options]
 */
export async function seedDatabase({ dryRun = true } = {}) {
  const files = await listSeedFiles();
  logger.info('Seed runner inspected Database/seeds', {
    seedsDir: SEEDS_DIR,
    database: env.db.name,
    environment: env.nodeEnv,
    fileCount: files.length,
    dryRun,
  });

  if (dryRun) {
    logger.info('Dry-run mode active; no seed statements were executed.', { files });
    return { executed: [], skipped: files, dryRun: true };
  }

  // TODO(phase-db): Execute idempotent SQL seeds inside a MySQL transaction.
  throw new Error('Live database seeding is intentionally gated until schema migrations are applied.');
}

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const dryRun = !process.argv.includes('--apply');
  seedDatabase({ dryRun })
    .then(async () => {
      await closePool();
    })
    .catch(async (error) => {
      logger.error('Seed runner failed', { error: error?.message });
      await closePool();
      process.exit(1);
    });
}

export default seedDatabase;
