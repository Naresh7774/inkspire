const multer = require('multer');
const { AppError } = require('./errorHandler');

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, WebP, and GIF images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});

module.exports = upload;
