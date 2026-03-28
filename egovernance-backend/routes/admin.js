const router = require('express').Router();
const authMiddleware = require('../middlewares/auth');
const rbac = require('../middlewares/rbac');
const loggerMiddleware = require('../middlewares/logger');
const { grant, revoke, getLogs } = require('../controllers/adminController');

router.post('/grant', authMiddleware, rbac('admin'), loggerMiddleware, grant);
router.post('/revoke', authMiddleware, rbac('admin'), loggerMiddleware, revoke);
router.get('/logs', authMiddleware, rbac('admin'), getLogs);

module.exports = router;