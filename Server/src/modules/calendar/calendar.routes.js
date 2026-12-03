import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  calendarController as defaultCalendarController,
  createCalendarController,
} from './calendar.controller.js';
import {
  calendarEventIdSchema,
  createCalendarEventSchema,
  listCalendarEventsSchema,
  timetableQuerySchema,
  updateCalendarEventSchema,
} from './calendar.validation.js';

export function createCalendarRouter({
  controller = defaultCalendarController,
  service = null,
} = {}) {
  const ctrl = service ? createCalendarController(service) : controller;
  const router = Router();

  router.use(authenticate);

  // Unified read-only timetable aggregation across sessions, tasks, exams, availability & events
  router.get('/', validateRequest(timetableQuerySchema), ctrl.getTimetable);

  // Independently editable standalone calendar events (`personal`, `reminder`)
  router.get('/events', validateRequest(listCalendarEventsSchema), ctrl.listEvents);
  router.post('/events', validateRequest(createCalendarEventSchema), ctrl.createEvent);
  router.patch('/events/:id', validateRequest(updateCalendarEventSchema), ctrl.updateEvent);
  router.delete('/events/:id', validateRequest(calendarEventIdSchema), ctrl.deleteEvent);

  return router;
}

const router = createCalendarRouter();

export default router;
