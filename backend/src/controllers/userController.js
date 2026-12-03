const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { uploadImage } = require('../config/cloudinary');
const userService = require('../services/userService');

const getRecommended = asyncHandler(async (req, res) => {
  const items = await userService.getRecommendedAuthors(req.user?.id, req.query.limit);
  res.json({ success: true, data: items });
});

const getProfile = asyncHandler(async (req, res) => {
  const profile = await userService.getProfileByUsername(req.params.username, req.user?.id);
  res.json({ success: true, data: profile });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const updated = await userService.updateProfile(req.user.id, req.body);
  res.json({ success: true, data: updated });
});

const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Image file is required.', 400, 'FILE_REQUIRED');
  const uploaded = await uploadImage(req.file, 'vellum/avatars');
  const data = await userService.updateAvatar(req.user.id, uploaded.url);
  res.json({ success: true, data });
});

const uploadCover = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Image file is required.', 400, 'FILE_REQUIRED');
  const uploaded = await uploadImage(req.file, 'vellum/covers');
  const data = await userService.updateCover(req.user.id, uploaded.url);
  res.json({ success: true, data });
});

const getMySettings = asyncHandler(async (req, res) => {
  const data = await userService.getSettings(req.user.id);
  res.json({ success: true, data });
});

const updateMySettings = asyncHandler(async (req, res) => {
  const data = await userService.updateSettings(req.user.id, req.body);
  res.json({ success: true, data });
});

const follow = asyncHandler(async (req, res) => {
  const data = await userService.followUser(req.user.id, req.params.id);
  res.json({ success: true, data });
});

const unfollow = asyncHandler(async (req, res) => {
  const data = await userService.unfollowUser(req.user.id, req.params.id);
  res.json({ success: true, data });
});

const getFollowers = asyncHandler(async (req, res) => {
  const data = await userService.getFollowers(req.params.id, req.query, req.user?.id);
  res.json({ success: true, data });
});

const getFollowing = asyncHandler(async (req, res) => {
  const data = await userService.getFollowing(req.params.id, req.query, req.user?.id);
  res.json({ success: true, data });
});

module.exports = {
  getRecommended,
  getProfile,
  updateMyProfile,
  uploadAvatar,
  uploadCover,
  getMySettings,
  updateMySettings,
  follow,
  unfollow,
  getFollowers,
  getFollowing,
};
