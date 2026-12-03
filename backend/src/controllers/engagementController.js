const { asyncHandler } = require('../middleware/errorHandler');
const engagementService = require('../services/engagementService');

const clapArticle = asyncHandler(async (req, res) => {
  const data = await engagementService.clapArticle(req.user.id, req.params.id, req.body.count);
  res.json({ success: true, data });
});

const addBookmark = asyncHandler(async (req, res) => {
  const data = await engagementService.addBookmark(req.user.id, req.params.id, req.body.list_name, req.body.note);
  res.json({ success: true, data });
});

const removeBookmark = asyncHandler(async (req, res) => {
  const data = await engagementService.removeBookmark(req.user.id, req.params.id);
  res.json({ success: true, data });
});

const getBookmarks = asyncHandler(async (req, res) => {
  const data = await engagementService.getBookmarks(req.user.id, req.query);
  res.json({ success: true, data });
});

const updateProgress = asyncHandler(async (req, res) => {
  const data = await engagementService.updateReadingProgress(req.user.id, req.params.id, req.body.progress_percent);
  res.json({ success: true, data });
});

const getHistory = asyncHandler(async (req, res) => {
  const data = await engagementService.getReadingHistory(req.user.id, req.query);
  res.json({ success: true, data });
});

const clearHistory = asyncHandler(async (req, res) => {
  const data = await engagementService.clearReadingHistory(req.user.id);
  res.json({ success: true, data });
});

const addHighlight = asyncHandler(async (req, res) => {
  const data = await engagementService.addHighlight(req.user.id, req.params.id, req.body);
  res.status(201).json({ success: true, data });
});

const updateHighlight = asyncHandler(async (req, res) => {
  const data = await engagementService.updateHighlight(req.user.id, req.params.id, req.body);
  res.json({ success: true, data });
});

const deleteHighlight = asyncHandler(async (req, res) => {
  const data = await engagementService.deleteHighlight(req.user.id, req.params.id);
  res.json({ success: true, data });
});

const getComments = asyncHandler(async (req, res) => {
  const data = await engagementService.getComments(req.params.id);
  res.json({ success: true, data });
});

const addComment = asyncHandler(async (req, res) => {
  const data = await engagementService.addComment(req.user.id, req.params.id, req.body.content, req.body.highlight_id);
  res.status(201).json({ success: true, data });
});

const deleteComment = asyncHandler(async (req, res) => {
  const data = await engagementService.deleteComment(req.user, req.params.id);
  res.json({ success: true, data });
});

const addReply = asyncHandler(async (req, res) => {
  const data = await engagementService.addReply(req.user.id, req.params.id, req.body.content);
  res.status(201).json({ success: true, data });
});

const deleteReply = asyncHandler(async (req, res) => {
  const data = await engagementService.deleteReply(req.user, req.params.id);
  res.json({ success: true, data });
});

const submitReport = asyncHandler(async (req, res) => {
  const data = await engagementService.submitReport(req.user.id, req.body);
  res.status(201).json({ success: true, data });
});

module.exports = {
  clapArticle,
  addBookmark,
  removeBookmark,
  getBookmarks,
  updateProgress,
  getHistory,
  clearHistory,
  addHighlight,
  updateHighlight,
  deleteHighlight,
  getComments,
  addComment,
  deleteComment,
  addReply,
  deleteReply,
  submitReport,
};
