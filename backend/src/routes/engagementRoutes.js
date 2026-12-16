const express = require('express');
const router = express.Router();
const engagementController = require('../controllers/engagementController');
const { requireAuth } = require('../middleware/auth');

router.post('/articles/:id/clap', requireAuth, engagementController.clapArticle);
router.post('/articles/:id/bookmark', requireAuth, engagementController.addBookmark);
router.delete('/articles/:id/bookmark', requireAuth, engagementController.removeBookmark);
router.get('/bookmarks', requireAuth, engagementController.getBookmarks);

router.post('/articles/:id/progress', requireAuth, engagementController.updateProgress);
router.get('/history', requireAuth, engagementController.getReadingHistory || engagementController.getHistory);
router.delete('/history', requireAuth, engagementController.clearHistory);

router.post('/articles/:id/highlights', requireAuth, engagementController.addHighlight);
router.put('/highlights/:id', requireAuth, engagementController.updateHighlight);
router.delete('/highlights/:id', requireAuth, engagementController.deleteHighlight);

router.get('/articles/:id/comments', engagementController.getComments);
router.post('/articles/:id/comments', requireAuth, engagementController.addComment);
router.delete('/comments/:id', requireAuth, engagementController.deleteComment);
router.post('/comments/:id/replies', requireAuth, engagementController.addReply);
router.delete('/replies/:id', requireAuth, engagementController.deleteReply);

router.post('/reports', requireAuth, engagementController.submitReport);

module.exports = router;
