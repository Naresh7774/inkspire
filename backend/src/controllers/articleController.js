const { asyncHandler } = require('../middleware/errorHandler');
const articleService = require('../services/articleService');

const getFeed = asyncHandler(async (req, res) => {
  const data = await articleService.getFeed(req.query, req.user);
  res.json({ success: true, data });
});

const getCategories = asyncHandler(async (req, res) => {
  const data = await articleService.getCategories();
  res.json({ success: true, data });
});

const getRecommendedTags = asyncHandler(async (req, res) => {
  const data = await articleService.getRecommendedTags(req.query.limit);
  res.json({ success: true, data });
});

const getMyStories = asyncHandler(async (req, res) => {
  const data = await articleService.getMyStories(req.user.id, req.query);
  res.json({ success: true, data });
});

const createArticle = asyncHandler(async (req, res) => {
  const data = await articleService.createArticle(req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

const updateArticle = asyncHandler(async (req, res) => {
  const data = await articleService.updateArticle(req.params.id, req.user.id, req.body);
  res.json({ success: true, data });
});

const getForEdit = asyncHandler(async (req, res) => {
  const data = await articleService.getArticleForEdit(req.params.id, req.user.id);
  res.json({ success: true, data });
});

const getVersions = asyncHandler(async (req, res) => {
  const data = await articleService.getVersions(req.params.id, req.user.id);
  res.json({ success: true, data });
});

const restoreVersion = asyncHandler(async (req, res) => {
  const data = await articleService.restoreVersion(req.params.id, req.params.versionId, req.user.id);
  res.json({ success: true, data });
});

const deleteArticle = asyncHandler(async (req, res) => {
  const data = await articleService.deleteArticle(req.params.id, req.user);
  res.json({ success: true, data });
});

const getBySlug = asyncHandler(async (req, res) => {
  const data = await articleService.getArticleBySlug(req.params.slug, req.user);
  res.json({ success: true, data });
});

module.exports = {
  getFeed,
  getCategories,
  getRecommendedTags,
  getMyStories,
  createArticle,
  updateArticle,
  getForEdit,
  getVersions,
  restoreVersion,
  deleteArticle,
  getBySlug,
};
