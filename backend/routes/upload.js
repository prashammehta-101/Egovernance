import { Router } from 'express';
import multer from 'multer';
import { mkdirSync } from 'fs';
import authMiddleware from '../middlewares/auth.js';
import { uploadDocument } from '../controllers/uploadController.js';

const router = Router();
mkdirSync('uploads', { recursive: true });

const upload = multer({ dest: 'uploads/' });

router.post('/', authMiddleware, upload.single('document'), uploadDocument);

export default router;
