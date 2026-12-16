const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const userController = require('../controllers/userController');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { validateRequest } = require('../middleware/validate');

router.get('/discover/recommended', optionalAuth, userController.getRecommended);
router.get('/me/settings', requireAuth, userController.getMySettings);
router.put('/me/settings', requireAuth, userController.updateMySettings);

router.put(
  '/me',
  requireAuth,
  [
    body('full_name').optional().trim().isLength({ min: 2, max: 120 }),
    body('username').optional().trim().toLowerCase().matches(/^[a-z0-9_]{3,30}$/),
    body('bio').optional().isLength({ max: 500 }),
  ],
  validateRequest,
  userController.updateMyProfile
);
router.post('/me/avatar', requireAuth, upload.single('image'), userController.uploadAvatar);
router.post('/me/cover', requireAuth, upload.single('image'), userController.uploadCover);

router.get('/:username', optionalAuth, userController.getProfile);
router.post('/:id/follow', requireAuth, userController.follow);
router.delete('/:id/follow', requireAuth, userController.unfollow);
router.get('/:id/followers', optionalAuth, userController.getFollowers);
router.get('/:id/following', optionalAuth, userController.getFollowing);

module.exports = router;
