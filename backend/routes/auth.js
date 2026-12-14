// Chủ sở hữu: TV1 — BR-07, BR-08.
const router = require('express').Router();
const { auth, trustedOrigin } = require('../middleware/auth');
const c = require('../controllers/authController');

router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.post('/register', trustedOrigin, c.register);
router.post('/login', trustedOrigin, c.login);
router.post('/refresh', trustedOrigin, c.refresh);
router.post('/logout', trustedOrigin, c.logout);
router.get('/me', auth, c.me);
router.patch('/me', auth, c.updateMe);
router.patch('/password', auth, c.changePassword);

module.exports = router;
