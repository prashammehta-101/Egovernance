const router = require('express').Router();
const { getNonce, login } = require('../controllers/authController');

router.get('/nonce/:walletAddress', getNonce);
router.post('/login', login);

module.exports = router;