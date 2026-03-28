const router = require('express').Router();
const authMiddleware = require('../middlewares/auth');
const { getRecords, verify } = require('../controllers/recordController');

router.get('/', getRecords);
router.post('/verify', authMiddleware, verify);

module.exports = router;