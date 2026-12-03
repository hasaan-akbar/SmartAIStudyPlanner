import cors from 'cors';
import express from 'express';
import { corsOptions } from './config/cors.js';
import { env } from './config/environment.js';
import { securityConfig } from './config/security.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { globalRateLimiter } from './middleware/rateLimiter.js';
import { requestLogger } from './middleware/requestLogger.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { paymentWebhookRouter } from './modules/payments/payment.routes.js';
import { subscriptionService } from './modules/subscriptions/subscription.service.js';
import healthRoutes from './routes/health.routes.js';
import apiRouter from './routes/index.js';

/**
 * Express v5 application factory (testable independently of network port binding).
 *
 * Middleware execution order:
 * 1. Security headers & trust-proxy configuration
 * 2. Request correlation ID & structured request logging
 * 3. Strict CORS allowlist
 * 4. Raw-body payment webhook route (before express.json() for HMAC signature checks)
 * 5. Bounded JSON & URL-encoded body parsing
 * 6. Global rate limiting
 * 7. Root `/health` and versioned `/api/v1/*` domain routers
 * 8. Catch-all 404 handler (`notFound`)
 * 9. Centralized 4-argument error handler (`errorHandler`)
 *
 * @returns {import('express').Express}
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('entitlementService', subscriptionService);
  if (env.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(securityHeaders);
  app.use(requestLogger);
  app.use(cors(corsOptions));

  // Mount payment webhooks prior to express.json() so signature verification receives raw bytes (BR-13)
  app.use(`${env.apiPrefix}/webhooks/payment`, paymentWebhookRouter);

  app.use(express.json({ limit: securityConfig.requestBodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: securityConfig.requestBodyLimit }));
  app.use(globalRateLimiter);

  app.use('/health', healthRoutes);
  app.use(env.apiPrefix, apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
