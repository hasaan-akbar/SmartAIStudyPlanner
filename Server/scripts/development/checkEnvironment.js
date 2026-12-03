import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { env, validateEnvironment } from '../../src/config/environment.js';
import { logger } from '../../src/utils/logger.js';

/**
 * Developer utility to inspect environment readiness without printing secret values.
 */
export function checkEnvironment() {
  const result = validateEnvironment({ requireRuntimeSecrets: env.isProduction });

  logger.info('Environment configuration summary', {
    nodeVersion: process.version,
    nodeEnv: env.nodeEnv,
    port: env.port,
    apiPrefix: env.apiPrefix,
    dbHost: env.db.host,
    dbPort: env.db.port,
    dbName: env.db.name,
    dbTimezone: env.db.timezone,
    corsOriginCount: env.cors.origins.length,
    aiProvider: env.ai.provider,
    paymentProvider: env.payment.provider,
    valid: result.valid,
    missingKeys: result.missing,
    errors: result.errors,
    warningCount: result.warnings.length,
  });

  return result;
}

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  const outcome = checkEnvironment();
  if (!outcome.valid) {
    process.exit(1);
  }
}

export default checkEnvironment;
