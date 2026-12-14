const router = require('express').Router();
const { auth, requireAdmin } = require('../middleware/auth');
const c = require('../controllers/userController');

router.use(auth, requireAdmin);

router.get('/', c.list);
router.patch('/:id/lock', c.lock);
router.patch('/:id/unlock', c.unlock);
router.delete('/:id', c.remove);

module.exports = router;
