const express = require('express');
const router = express.Router();
const articleController = require('../controllers/articleController');
const { requireAuth, optionalAuth } = require('../middleware/auth');

router.get('/feed', optionalAuth, articleController.getFeed);
router.get('/categories', articleController.getCategories);
router.get('/tags/recommended', articleController.getRecommendedTags);
router.get('/my/stories', requireAuth, articleController.getMyStories);

router.post('/', requireAuth, articleController.createArticle);
router.get('/:id/edit', requireAuth, articleController.getForEdit);
router.put('/:id', requireAuth, articleController.updateArticle);
router.delete('/:id', requireAuth, articleController.deleteArticle);
router.get('/:id/versions', requireAuth, articleController.getVersions);
router.post('/:id/versions/:versionId/restore', requireAuth, articleController.restoreVersion);

router.get('/:slug', optionalAuth, articleController.getBySlug);

module.exports = router;
