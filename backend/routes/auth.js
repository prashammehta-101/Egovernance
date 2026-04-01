import { Router } from 'express';
import { getNonce, login } from '../controllers/authController.js';

const router = Router();

router.get('/nonce/:walletAddress', getNonce);
router.post('/login', login);

export default router;
