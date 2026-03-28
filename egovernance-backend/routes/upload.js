const router = require('express').Router();
const multer = require('multer');
const authMiddleware = require('../middlewares/auth');
const loggerMiddleware = require('../middlewares/logger');
const { uploadDocument } = require('../controllers/uploadController');

const upload = multer({ dest: 'uploads/' });

router.post('/', authMiddleware, loggerMiddleware, upload.single('document'), uploadDocument);

module.exports = router;