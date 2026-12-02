import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { analyticsController } from './analytics.controller.js';

const router = Router();

router.use(authenticate);

router.get('/progress', analyticsController.getProgress);
router.get('/dashboard-summary', analyticsController.getDashboardSummary);

export default router;
