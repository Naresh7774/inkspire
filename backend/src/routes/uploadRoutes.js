const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadImage } = require('../config/cloudinary');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

router.post(
  '/image',
  requireAuth,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError('Please select an image to upload.', 400, 'FILE_REQUIRED');
    }
    const folder = req.body.folder || 'vellum/articles';
    const result = await uploadImage(req.file, folder);
    res.status(201).json({ success: true, data: result });
  })
);

module.exports = router;
