const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user.id;

    const [totals, followersRow, followingRow, topArticles, categoryBreakdown] = await Promise.all([
      db.queryOne(
        `SELECT COUNT(*) AS total_stories,
                SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_stories,
                SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft_stories,
                SUM(CASE WHEN status = 'scheduled' THEN 1 ELSE 0 END) AS scheduled_stories,
                COALESCE(SUM(views_count), 0) AS total_views,
                COALESCE(SUM(claps_count), 0) AS total_claps,
                COALESCE(SUM(comments_count), 0) AS total_comments,
                COALESCE(SUM(bookmarks_count), 0) AS total_bookmarks
         FROM articles WHERE author_id = ?`,
        [userId]
      ),
      db.queryOne('SELECT COUNT(*) AS count FROM follows WHERE following_id = ?', [userId]),
      db.queryOne('SELECT COUNT(*) AS count FROM follows WHERE follower_id = ?', [userId]),
      db.query(
        `SELECT id, title, slug, published_at, views_count, claps_count, comments_count, bookmarks_count, reading_time_minutes
         FROM articles
         WHERE author_id = ? AND status = 'published'
         ORDER BY views_count DESC, claps_count DESC
         LIMIT 8`,
        [userId]
      ),
      db.query(
        `SELECT COALESCE(c.name, 'Uncategorized') AS category, COUNT(*) AS stories, COALESCE(SUM(a.views_count), 0) AS views
         FROM articles a
         LEFT JOIN categories c ON c.id = a.category_id
         WHERE a.author_id = ? AND a.status = 'published'
         GROUP BY category
         ORDER BY views DESC`,
        [userId]
      ),
    ]);

    res.json({
      success: true,
      data: {
        summary: {
          ...totals,
          followers_count: followersRow?.count || 0,
          following_count: followingRow?.count || 0,
        },
        top_articles: topArticles,
        category_breakdown: categoryBreakdown,
      },
    });
  })
);

module.exports = router;
