import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import {
  listSendersHandler,
  createSenderHandler,
  deleteSenderHandler,
} from './senders.controller';

const router = Router();

router.use(requireAuth);

router.get('/', listSendersHandler);
router.post('/', createSenderHandler);
router.delete('/:id', deleteSenderHandler);

export default router;
