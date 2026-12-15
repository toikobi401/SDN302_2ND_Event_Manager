// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const router = require('express').Router();
const { optionalAuth } = require('../middleware/auth');
const c = require('../controllers/publicController');

// BR-17: danh mục cố định, không cần danh tính hoặc phiên đăng nhập.
router.get('/categories', c.categories);

// Khách xem được (BR-02); đăng nhập rồi thì biết thêm isRegistered / thông tin online
router.use(optionalAuth);

router.get('/events/open', c.openEvents);
router.get('/events/:id', c.eventDetail);

module.exports = router;
