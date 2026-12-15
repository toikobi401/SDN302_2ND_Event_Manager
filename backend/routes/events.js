// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
const router = require('express').Router();
const { auth } = require('../middleware/auth');
const { uploadCover } = require('../middleware/upload');
const events = require('../controllers/eventController');
const reg = require('../controllers/registrationController');

router.use(auth);

// /mine phải đứng trước /:id
router.get('/mine', reg.mine);
router.get('/', events.list);
router.get('/:id', events.getOne);
router.post('/', uploadCover, events.create); // multipart, ảnh ở trường "cover"
router.put('/:id', uploadCover, events.update);
router.delete('/:id', events.remove);
router.post('/:id/close', events.close);

// TV3: đăng ký tham gia & người tham gia
router.get('/:id/participants', reg.participants);

router.post('/:id/register', reg.register);
router.put('/:id/register', reg.update);
router.delete('/:id/register', reg.unregister);

module.exports = router;
