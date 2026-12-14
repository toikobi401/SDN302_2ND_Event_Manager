const router = require('express').Router();
const { auth } = require('../middleware/auth');
const c = require('../controllers/authController');

router.post('/register', c.register);
router.post('/login', c.login);
router.get('/me', auth, c.me);
router.patch('/me', auth, c.updateMe);
router.patch('/password', auth, c.changePassword);

module.exports = router;
