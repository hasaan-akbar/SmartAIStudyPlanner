import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { createSearchController, searchController } from './search.controller.js';
import { globalSearchQuerySchema } from './search.validation.js';

/**
 * Factory creating the Global Search Express router.
 * Strictly requires authentication so workspace records are NEVER searchable by guests.
 */
export function createSearchRouter({ controller = searchController, service = null } = {}) {
  const ctrl = service ? createSearchController(service) : controller;
  const router = Router();

  router.use(authenticate);
  router.get('/', validateRequest(globalSearchQuerySchema), ctrl.search);

  return router;
}

export const searchRouter = createSearchRouter();

export default searchRouter;
