const express = require('express');
const router = express.Router();
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadImage } = require('../config/cloudinary');
const pubService = require('../services/publicationService');

router.get('/', asyncHandler(async (req, res) => {
  const data = await pubService.getAllPublications(req.query);
  res.json({ success: true, data });
}));

router.get('/my/all', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.getMyPublications(req.user.id);
  res.json({ success: true, data });
}));

router.post('/', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.createPublication(req.user.id, req.body);
  res.status(201).json({ success: true, data });
}));

router.get('/:slug', optionalAuth, asyncHandler(async (req, res) => {
  const data = await pubService.getPublicationBySlug(req.params.slug, req.user?.id);
  res.json({ success: true, data });
}));

router.put('/:slug', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.updatePublication(req.params.slug, req.user.id, req.body);
  res.json({ success: true, data });
}));

router.post('/:slug/upload', requireAuth, upload.single('image'), asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Image file is required.', 400, 'FILE_REQUIRED');
  const uploaded = await uploadImage(req.file, 'vellum/publications');
  res.json({ success: true, data: uploaded });
}));

router.get('/:slug/members', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.getMembersList(req.params.slug, req.user.id);
  res.json({ success: true, data });
}));

router.post('/:slug/members', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.inviteMember(req.params.slug, req.user.id, req.body);
  res.status(201).json({ success: true, data });
}));

router.post('/:slug/invites/respond', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.respondToInvite(req.params.slug, req.user.id, Boolean(req.body.accept));
  res.json({ success: true, data });
}));

router.put('/:slug/members/:userId', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.updateMemberRole(req.params.slug, req.user.id, req.params.userId, req.body.role);
  res.json({ success: true, data });
}));

router.delete('/:slug/members/:userId', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.removeMember(req.params.slug, req.user.id, req.params.userId);
  res.json({ success: true, data });
}));

router.post('/:slug/submissions', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.submitArticle(req.params.slug, req.user.id, req.body.article_id);
  res.status(201).json({ success: true, data });
}));

router.get('/:slug/submissions', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.getSubmissions(req.params.slug, req.user.id);
  res.json({ success: true, data });
}));

router.post('/:slug/submissions/:subId/review', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.reviewSubmission(req.params.slug, req.user.id, req.params.subId, req.body);
  res.json({ success: true, data });
}));

router.delete('/:slug/articles/:articleId', requireAuth, asyncHandler(async (req, res) => {
  const data = await pubService.removeArticleFromPub(req.params.slug, req.user.id, req.params.articleId);
  res.json({ success: true, data });
}));

module.exports = router;
