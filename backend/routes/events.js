// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
const router = require('express').Router();
const { auth } = require('../middleware/auth');
const { uploadCover } = require('../middleware/upload');
const events = require('../controllers/eventController');
const reg = require('../controllers/registrationController');
const org = require('../controllers/organizerController');
const checkin = require('../controllers/checkinController');

router.use(auth);

// /mine phải đứng trước /:id
router.get('/mine', reg.mine);
router.get('/', events.list);
router.post('/', uploadCover, events.create); // multipart, ảnh ở trường "cover"
router.put('/:id', uploadCover, events.update);
router.delete('/:id', events.remove);
router.post('/:id/close', events.close);

// TV3: đăng ký tham gia & người tham gia
router.get('/:id/participants', reg.participants);

router.post('/:id/register', reg.register);
router.put('/:id/register', reg.update);
router.delete('/:id/register', reg.unregister);

// Ban tổ chức (BR-52) và soát vé (BR-54)
router.get('/:id/organizers', org.list);
router.post('/:id/organizers', org.add);
router.delete('/:id/organizers/:userId', org.remove);
router.get('/:id/checkin', checkin.summary);
router.get('/:id/checkin/:code', checkin.preview);
router.post('/:id/checkin', checkin.confirm);

module.exports = router;
