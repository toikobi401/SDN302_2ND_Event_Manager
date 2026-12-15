// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// Ảnh bìa sự kiện (BR-10): JPG/PNG, tối đa 2 MB, lưu ở backend/uploads.
// Sau middleware, req.body.coverImage = '/uploads/<tên file>' để controller lưu thẳng vào Event.coverImage.
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png' };

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  // Tên ngẫu nhiên: không ghi đè, không dùng tên người dùng gửi (tránh ../)
  filename: (req, file, cb) => cb(null, crypto.randomUUID() + TYPES[file.mimetype]),
});

const multerCover = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (TYPES[file.mimetype]) return cb(null, true);
    const err = new Error('Ảnh bìa phải là JPG hoặc PNG');
    err.status = 400;
    cb(err);
  },
}).single('cover');

// Nhận multipart với trường file "cover"; không gửi file thì cho qua.
function uploadCover(req, res, next) {
  multerCover(req, res, (err) => {
    if (err) return next(err);
    if (req.file) req.body.coverImage = '/uploads/' + req.file.filename;
    next();
  });
}

// Xoá file ảnh cũ khi đổi ảnh / xoá sự kiện. Chỉ xoá file nằm trong UPLOAD_DIR.
function removeUpload(coverImage) {
  if (!coverImage) return;
  if (path.basename(coverImage).startsWith('sample-')) return; // ảnh của dữ liệu mẫu được commit, dùng lại mỗi lần nạp lại dữ liệu mẫu
  const file = path.join(UPLOAD_DIR, path.basename(coverImage));
  fs.rm(file, { force: true }, () => {});
}

module.exports = { uploadCover, removeUpload, UPLOAD_DIR };
