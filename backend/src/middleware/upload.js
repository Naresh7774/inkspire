const multer = require('multer');
const { AppError } = require('./errorHandler');

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

/**
 * Inspect binary magic bytes to verify actual image format rather than trusting headers alone.
 */
function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png' };
  }

  // GIF87a / GIF89a
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') {
      return { mime: 'image/gif', ext: '.gif' };
    }
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }

  return null;
}

/**
 * Validate uploaded image size, declared MIME type, and actual binary signature.
 */
function validateImageBuffer(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    throw new AppError('Uploaded image buffer is empty.', 400, 'INVALID_IMAGE');
  }

  if (file.buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new AppError('Image exceeds maximum 5 MB limit.', 400, 'FILE_TOO_LARGE');
  }

  const detected = detectImageType(file.buffer);
  if (!detected) {
    throw new AppError('Unsupported or invalid image file signature. Allowed: JPEG, PNG, WebP, GIF.', 400, 'INVALID_FILE_SIGNATURE');
  }

  if (file.mimetype && file.mimetype !== detected.mime) {
    throw new AppError('Image content signature does not match declared MIME type.', 400, 'INVALID_FILE_SIGNATURE');
  }

  return detected;
}

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Only JPEG, PNG, WebP, and GIF images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});

module.exports = upload;
module.exports.MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_BYTES;
module.exports.ALLOWED_MIME_TYPES = ALLOWED_MIME_TYPES;
module.exports.detectImageType = detectImageType;
module.exports.validateImageBuffer = validateImageBuffer;
