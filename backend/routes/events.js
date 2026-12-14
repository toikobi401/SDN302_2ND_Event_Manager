const router = require('express').Router();
const { auth } = require('../middleware/auth');
const events = require('../controllers/eventController');
const reg = require('../controllers/registrationController');

router.use(auth);

// /mine phải đứng trước /:id
router.get('/mine', reg.mine);
router.get('/', events.list);
router.post('/', events.create);
router.put('/:id', events.update);
router.delete('/:id', events.remove);
router.get('/:id/participants', events.participants);

router.post('/:id/register', reg.register);
router.delete('/:id/register', reg.unregister);

module.exports = router;
