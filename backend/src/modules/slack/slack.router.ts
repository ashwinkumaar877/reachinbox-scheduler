import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import {
  connectSlackHandler,
  slackCallbackHandler,
  getSlackStatusHandler,
  disconnectSlackHandler,
} from './slack.controller';

const router = Router();

router.get('/connect', requireAuth, connectSlackHandler);
router.get('/callback', slackCallbackHandler);
router.get('/status', requireAuth, getSlackStatusHandler);
router.post('/disconnect', requireAuth, disconnectSlackHandler);

export default router;
