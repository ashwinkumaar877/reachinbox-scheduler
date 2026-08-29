import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import {
  scheduleEmailsHandler,
  getScheduledEmailsHandler,
  getSentEmailsHandler,
  searchEmailsHandler,
  getEmailByIdHandler,
} from './emails.controller';

const router = Router();

router.use(requireAuth);

router.post('/schedule', scheduleEmailsHandler);
router.get('/scheduled', getScheduledEmailsHandler);
router.get('/sent', getSentEmailsHandler);
router.get('/search', searchEmailsHandler);
router.get('/:id', getEmailByIdHandler);

export default router;
