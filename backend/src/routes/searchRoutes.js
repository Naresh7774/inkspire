const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../middleware/errorHandler');
const { optionalAuth } = require('../middleware/auth');
const searchService = require('../services/searchService');

router.get(
  '/suggestions',
  asyncHandler(async (req, res) => {
    const data = await searchService.getSuggestions(req.query.q);
    res.json({ success: true, data });
  })
);

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const data = await searchService.searchAll(req.query, req.user);
    res.json({ success: true, data });
  })
);

module.exports = router;
