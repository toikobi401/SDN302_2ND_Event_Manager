// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
const router = require('express').Router();
const { auth } = require('../middleware/auth');
const reg = require('../controllers/registrationController');

router.use(auth);
router.get('/mine', reg.myRegistrations);

module.exports = router;
