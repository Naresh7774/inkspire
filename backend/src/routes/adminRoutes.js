const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { makeSlug, parsePagination } = require('../utils/helpers');

router.use(requireAuth, requireRole('admin', 'moderator'));

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [users, articles, pubs, reports, subs] = await Promise.all([
      db.queryOne('SELECT COUNT(*) AS total, SUM(membership_tier = "premium") AS premium FROM users'),
      db.queryOne('SELECT COUNT(*) AS total, SUM(status = "published") AS published, COALESCE(SUM(views_count), 0) AS views FROM articles'),
      db.queryOne('SELECT COUNT(*) AS total FROM publications'),
      db.queryOne('SELECT COUNT(*) AS open_reports FROM reports WHERE status = "open"'),
      db.queryOne('SELECT COUNT(*) AS active_paid FROM subscriptions WHERE status = "active" AND plan_code != "free"'),
    ]);

    res.json({
      success: true,
      data: {
        users_total: users.total,
        premium_users: users.premium || 0,
        articles_total: articles.total,
        published_articles: articles.published || 0,
        total_views: articles.views || 0,
        publications_total: pubs.total,
        open_reports: reports.open_reports || 0,
        active_paid_subscriptions: subs.active_paid || 0,
      },
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { limit, offset, page } = parsePagination(req.query, 20);
    const q = (req.query.q || '').trim();
    const where = q ? 'WHERE u.username LIKE ? OR u.email LIKE ? OR u.full_name LIKE ?' : '';
    const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];

    const items = await db.query(
      `SELECT u.id, u.username, u.email, u.full_name, u.avatar_url, u.role, u.membership_tier,
              u.is_verified, u.is_suspended, u.created_at,
              (SELECT COUNT(*) FROM articles WHERE author_id = u.id) AS articles_count
       FROM users u ${where}
       ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    res.json({ success: true, data: { items, page, limit } });
  })
);

router.patch(
  '/users/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { role, is_verified, is_suspended, membership_tier } = req.body;
    const user = await db.queryOne('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

    await db.query(
      `UPDATE users SET role = ?, is_verified = ?, is_suspended = ?, membership_tier = ? WHERE id = ?`,
      [
        ['user', 'moderator', 'admin'].includes(role) ? role : user.role,
        is_verified !== undefined ? (is_verified ? 1 : 0) : user.is_verified,
        is_suspended !== undefined ? (is_suspended ? 1 : 0) : user.is_suspended,
        ['free', 'premium'].includes(membership_tier) ? membership_tier : user.membership_tier,
        req.params.id,
      ]
    );
    res.json({ success: true, message: 'User updated.' });
  })
);

router.get(
  '/articles',
  asyncHandler(async (req, res) => {
    const { limit, offset, page } = parsePagination(req.query, 20);
    const items = await db.query(
      `SELECT a.id, a.title, a.slug, a.status, a.visibility, a.is_featured, a.views_count, a.claps_count, a.published_at, a.created_at,
              u.username AS author_username, u.full_name AS author_name, c.name AS category_name
       FROM articles a
       JOIN users u ON u.id = a.author_id
       LEFT JOIN categories c ON c.id = a.category_id
       ORDER BY a.created_at DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );
    res.json({ success: true, data: { items, page, limit } });
  })
);

router.patch(
  '/articles/:id',
  asyncHandler(async (req, res) => {
    const article = await db.queryOne('SELECT * FROM articles WHERE id = ?', [req.params.id]);
    if (!article) throw new AppError('Article not found.', 404, 'NOT_FOUND');

    const { is_featured, status } = req.body;
    await db.query('UPDATE articles SET is_featured = ?, status = ? WHERE id = ?', [
      is_featured !== undefined ? (is_featured ? 1 : 0) : article.is_featured,
      ['draft', 'scheduled', 'published', 'archived', 'rejected'].includes(status) ? status : article.status,
      req.params.id,
    ]);
    res.json({ success: true, message: 'Article updated.' });
  })
);

router.delete(
  '/articles/:id',
  asyncHandler(async (req, res) => {
    await db.query('DELETE FROM articles WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Article deleted.' });
  })
);

router.get(
  '/publications',
  asyncHandler(async (req, res) => {
    const items = await db.query(
      `SELECT p.*, u.username AS owner_username, u.full_name AS owner_name,
              (SELECT COUNT(*) FROM articles WHERE publication_id = p.id) AS articles_count
       FROM publications p JOIN users u ON u.id = p.owner_id
       ORDER BY p.created_at DESC LIMIT 50`
    );
    res.json({ success: true, data: items });
  })
);

router.patch(
  '/publications/:id',
  asyncHandler(async (req, res) => {
    const pub = await db.queryOne('SELECT * FROM publications WHERE id = ?', [req.params.id]);
    if (!pub) throw new AppError('Publication not found.', 404, 'NOT_FOUND');
    const { is_verified, is_suspended } = req.body;
    await db.query('UPDATE publications SET is_verified = ?, is_suspended = ? WHERE id = ?', [
      is_verified !== undefined ? (is_verified ? 1 : 0) : pub.is_verified,
      is_suspended !== undefined ? (is_suspended ? 1 : 0) : pub.is_suspended,
      req.params.id,
    ]);
    res.json({ success: true, message: 'Publication updated.' });
  })
);

router.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const { name, description, icon, display_order } = req.body;
    if (!name?.trim()) throw new AppError('Category name is required.', 400, 'INVALID_NAME');
    const slug = makeSlug(name, false);
    const result = await db.query(
      `INSERT INTO categories (name, slug, description, icon, display_order) VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), slug, description?.trim() || null, icon || 'BookOpen', parseInt(display_order, 10) || 10]
    );
    const created = await db.queryOne('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: created });
  })
);

router.delete(
  '/categories/:id',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    await db.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Category removed.' });
  })
);

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const items = await db.query(
      `SELECT r.*, u.username AS reporter_username, u.full_name AS reporter_name
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       ORDER BY FIELD(r.status, 'open', 'reviewing', 'resolved', 'dismissed'), r.created_at DESC
       LIMIT 100`
    );
    res.json({ success: true, data: items });
  })
);

router.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const { status, resolution_note } = req.body;
    if (!['open', 'reviewing', 'resolved', 'dismissed'].includes(status)) {
      throw new AppError('Invalid report status.', 400, 'INVALID_STATUS');
    }
    await db.query(
      `UPDATE reports SET status = ?, resolved_by = ?, resolution_note = ? WHERE id = ?`,
      [status, req.user.id, resolution_note || null, req.params.id]
    );
    res.json({ success: true, message: 'Report updated.' });
  })
);

module.exports = router;
