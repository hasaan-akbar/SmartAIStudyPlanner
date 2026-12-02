import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { idParamSchema } from '../../validators/common.validation.js';
import { calendarController } from './calendar.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', calendarController.getTimetable);
router.get('/events', calendarController.listEvents);
router.post('/events', calendarController.createEvent);
router.delete('/events/:id', validateRequest(idParamSchema('id')), calendarController.deleteEvent);

export default router;
