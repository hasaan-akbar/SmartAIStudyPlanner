import { env } from './environment.js';

/**
 * Strict CORS configuration (SRS §15).
 * Allows only explicitly configured origins and supports HttpOnly credentials
 * matching Client/src/services/api/httpClient.js (`withCredentials: true`).
 */
const allowedOrigins = new Set(env.cors.origins);

export const corsOptions = Object.freeze({
  origin(origin, callback) {
    // Allow non-browser requests (e.g., server-to-server health probes, webhooks)
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`Origin '${origin}' is not permitted by CORS policy.`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Accept',
    'Authorization',
    'X-Request-Id',
    'Idempotency-Key',
    'X-Idempotency-Key',
  ],
  exposedHeaders: ['X-Request-Id', 'Retry-After'],
  optionsSuccessStatus: 204,
});

export default corsOptions;
