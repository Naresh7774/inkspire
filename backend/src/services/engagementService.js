const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { parsePagination } = require('../utils/helpers');
const { createNotification } = require('./notificationService');

async function clapArticle(userId, articleId, increment = 1) {
  const delta = Math.min(10, Math.max(1, parseInt(increment, 10) || 1));
  const article = await db.queryOne(
    'SELECT id, author_id, title, slug, status FROM articles WHERE id = ?',
    [articleId]
  );
  if (!article || article.status !== 'published') {
    throw new AppError('Published story not found.', 404, 'ARTICLE_NOT_FOUND');
  }

  const result = await db.withTransaction(async (conn) => {
    const [existingRows] = await conn.execute(
      'SELECT id, count FROM claps WHERE article_id = ? AND user_id = ? FOR UPDATE',
      [articleId, userId]
    );
    const currentCount = existingRows[0]?.count || 0;
    if (currentCount >= 50) {
      return { my_claps: 50, added: 0 };
    }
    const nextCount = Math.min(50, currentCount + delta);
    const actualAdded = nextCount - currentCount;

    if (existingRows[0]) {
      await conn.execute('UPDATE claps SET count = ? WHERE id = ?', [nextCount, existingRows[0].id]);
    } else {
      await conn.execute('INSERT INTO claps (article_id, user_id, count) VALUES (?, ?, ?)', [
        articleId,
        userId,
        nextCount,
      ]);
    }

    await conn.execute('UPDATE articles SET claps_count = claps_count + ? WHERE id = ?', [
      actualAdded,
      articleId,
    ]);

    return { my_claps: nextCount, added: actualAdded, firstClap: currentCount === 0 };
  });

  if (result.firstClap) {
    const actor = await db.queryOne('SELECT full_name FROM users WHERE id = ?', [userId]);
    await createNotification({
      userId: article.author_id,
      actorId: userId,
      type: 'clap',
      entityType: 'article',
      entityId: article.id,
      message: `${actor.full_name} clapped for "${article.title}".`,
      link: `/story/${article.slug}`,
    });
  }

  const updated = await db.queryOne('SELECT claps_count FROM articles WHERE id = ?', [articleId]);
  return {
    claps_count: updated.claps_count,
    my_claps: result.my_claps,
    max_claps: 50,
  };
}

async function addBookmark(userId, articleId, listName = 'Reading List', note = null) {
  const article = await db.queryOne("SELECT id FROM articles WHERE id = ? AND status = 'published'", [articleId]);
  if (!article) throw new AppError('Article not found.', 404, 'ARTICLE_NOT_FOUND');

  const res = await db.query(
    `INSERT INTO bookmarks (user_id, article_id, list_name, note)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE list_name = VALUES(list_name), note = VALUES(note)`,
    [userId, articleId, (listName || 'Reading List').trim().slice(0, 80), note || null]
  );

  if (res.affectedRows === 1) {
    await db.query('UPDATE articles SET bookmarks_count = bookmarks_count + 1 WHERE id = ?', [articleId]);
  }
  return { bookmarked: true, list_name: listName || 'Reading List' };
}

async function removeBookmark(userId, articleId) {
  const res = await db.query('DELETE FROM bookmarks WHERE user_id = ? AND article_id = ?', [userId, articleId]);
  if (res.affectedRows > 0) {
    await db.query('UPDATE articles SET bookmarks_count = GREATEST(0, bookmarks_count - 1) WHERE id = ?', [articleId]);
  }
  return { bookmarked: false };
}

async function getBookmarks(userId, query) {
  const { page, limit, offset } = parsePagination(query, 15);
  const listName = query.list || null;
  const where = ['b.user_id = ?'];
  const params = [userId];
  if (listName) {
    where.push('b.list_name = ?');
    params.push(listName);
  }

  const items = await db.query(
    `SELECT b.id AS bookmark_id, b.list_name, b.note AS bookmark_note, b.created_at AS bookmarked_at,
            a.id, a.title, a.subtitle, a.slug, a.excerpt, a.cover_image_url, a.published_at,
            a.reading_time_minutes, a.claps_count, a.comments_count, a.visibility,
            u.username AS author_username, u.full_name AS author_name, u.avatar_url AS author_avatar,
            c.name AS category_name, c.slug AS category_slug
     FROM bookmarks b
     JOIN articles a ON a.id = b.article_id
     JOIN users u ON u.id = a.author_id
     LEFT JOIN categories c ON c.id = a.category_id
     WHERE ${where.join(' AND ')}
     ORDER BY b.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const lists = await db.query(
    `SELECT list_name, COUNT(*) AS count FROM bookmarks WHERE user_id = ? GROUP BY list_name ORDER BY list_name ASC`,
    [userId]
  );

  return { items, lists, page, limit };
}

async function updateReadingProgress(userId, articleId, progressPercent) {
  const pct = Math.min(100, Math.max(0, parseInt(progressPercent, 10) || 0));
  const settings = await db.queryOne('SELECT show_reading_history FROM user_settings WHERE user_id = ?', [userId]);
  if (settings && !settings.show_reading_history) {
    return { tracked: false };
  }

  await db.query(
    `INSERT INTO reading_history (user_id, article_id, progress_percent, read_count, last_read_at)
     VALUES (?, ?, ?, 1, NOW())
     ON DUPLICATE KEY UPDATE progress_percent = GREATEST(progress_percent, VALUES(progress_percent)), last_read_at = NOW()`,
    [userId, articleId, pct]
  );
  return { tracked: true, progress_percent: pct };
}

async function getReadingHistory(userId, query) {
  const { page, limit, offset } = parsePagination(query, 20);
  const items = await db.query(
    `SELECT rh.progress_percent, rh.read_count, rh.last_read_at,
            a.id, a.title, a.subtitle, a.slug, a.excerpt, a.cover_image_url, a.reading_time_minutes,
            a.published_at, a.claps_count, a.visibility,
            u.username AS author_username, u.full_name AS author_name, u.avatar_url AS author_avatar
     FROM reading_history rh
     JOIN articles a ON a.id = rh.article_id
     JOIN users u ON u.id = a.author_id
     WHERE rh.user_id = ? AND a.status = 'published'
     ORDER BY rh.last_read_at DESC
     LIMIT ? OFFSET ?`,
    [userId, limit, offset]
  );
  return { items, page, limit };
}

async function clearReadingHistory(userId) {
  await db.query('DELETE FROM reading_history WHERE user_id = ?', [userId]);
  return { cleared: true };
}

async function addHighlight(userId, articleId, payload) {
  const selectedText = (payload.selected_text || '').trim();
  if (!selectedText || selectedText.length < 3) {
    throw new AppError('Highlight text must be at least 3 characters.', 400, 'INVALID_HIGHLIGHT');
  }

  const res = await db.query(
    `INSERT INTO highlights (article_id, user_id, selected_text, prefix_context, suffix_context, start_offset, end_offset, note, is_public)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      articleId,
      userId,
      selectedText.slice(0, 2000),
      payload.prefix_context ? payload.prefix_context.slice(0, 120) : null,
      payload.suffix_context ? payload.suffix_context.slice(0, 120) : null,
      payload.start_offset || null,
      payload.end_offset || null,
      payload.note ? payload.note.trim().slice(0, 1000) : null,
      payload.is_public === false ? 0 : 1,
    ]
  );

  return db.queryOne(
    `SELECT h.*, u.username, u.full_name, u.avatar_url
     FROM highlights h JOIN users u ON u.id = h.user_id WHERE h.id = ?`,
    [res.insertId]
  );
}

async function updateHighlight(userId, highlightId, payload) {
  const existing = await db.queryOne('SELECT * FROM highlights WHERE id = ?', [highlightId]);
  if (!existing) throw new AppError('Highlight not found.', 404, 'NOT_FOUND');
  if (Number(existing.user_id) !== Number(userId)) throw new AppError('Forbidden', 403, 'FORBIDDEN');

  await db.query('UPDATE highlights SET note = ?, is_public = ? WHERE id = ?', [
    payload.note !== undefined ? (payload.note?.trim() || null) : existing.note,
    payload.is_public !== undefined ? (payload.is_public ? 1 : 0) : existing.is_public,
    highlightId,
  ]);
  return db.queryOne('SELECT * FROM highlights WHERE id = ?', [highlightId]);
}

async function deleteHighlight(userId, highlightId) {
  const existing = await db.queryOne('SELECT id, user_id FROM highlights WHERE id = ?', [highlightId]);
  if (!existing) throw new AppError('Highlight not found.', 404, 'NOT_FOUND');
  if (Number(existing.user_id) !== Number(userId)) throw new AppError('Forbidden', 403, 'FORBIDDEN');
  await db.query('DELETE FROM highlights WHERE id = ?', [highlightId]);
  return { deleted: true };
}

async function getComments(articleId) {
  const comments = await db.query(
    `SELECT c.*, u.username, u.full_name, u.avatar_url, u.is_verified,
            h.selected_text AS highlight_text
     FROM comments c
     JOIN users u ON u.id = c.user_id
     LEFT JOIN highlights h ON h.id = c.highlight_id
     WHERE c.article_id = ? AND c.is_deleted = 0
     ORDER BY c.created_at DESC`,
    [articleId]
  );

  if (!comments.length) return [];

  const ids = comments.map((c) => c.id);
  const replies = await db.query(
    `SELECT r.*, u.username, u.full_name, u.avatar_url, u.is_verified
     FROM comment_replies r
     JOIN users u ON u.id = r.user_id
     WHERE r.comment_id IN (${ids.map(() => '?').join(',')}) AND r.is_deleted = 0
     ORDER BY r.created_at ASC`,
    ids
  );

  const replyMap = new Map();
  for (const r of replies) {
    if (!replyMap.has(r.comment_id)) replyMap.set(r.comment_id, []);
    replyMap.get(r.comment_id).push(r);
  }

  return comments.map((c) => ({
    ...c,
    replies: replyMap.get(c.id) || [],
  }));
}

async function addComment(userId, articleId, content, highlightId = null) {
  const cleaned = (content || '').trim();
  if (!cleaned) throw new AppError('Comment cannot be empty.', 400, 'EMPTY_COMMENT');

  const article = await db.queryOne('SELECT id, author_id, title, slug FROM articles WHERE id = ?', [articleId]);
  if (!article) throw new AppError('Article not found.', 404, 'ARTICLE_NOT_FOUND');

  const commentId = await db.withTransaction(async (conn) => {
    const [res] = await conn.execute(
      `INSERT INTO comments (article_id, user_id, highlight_id, content) VALUES (?, ?, ?, ?)`,
      [articleId, userId, highlightId || null, cleaned]
    );
    await conn.execute('UPDATE articles SET comments_count = comments_count + 1 WHERE id = ?', [articleId]);
    return res.insertId;
  });

  const actor = await db.queryOne('SELECT full_name FROM users WHERE id = ?', [userId]);
  await createNotification({
    userId: article.author_id,
    actorId: userId,
    type: 'comment',
    entityType: 'article',
    entityId: article.id,
    message: `${actor.full_name} responded to "${article.title}".`,
    link: `/story/${article.slug}`,
  });

  const created = await db.queryOne(
    `SELECT c.*, u.username, u.full_name, u.avatar_url, u.is_verified
     FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`,
    [commentId]
  );
  return { ...created, replies: [] };
}

async function deleteComment(user, commentId) {
  const comment = await db.queryOne('SELECT * FROM comments WHERE id = ?', [commentId]);
  if (!comment) throw new AppError('Comment not found.', 404, 'NOT_FOUND');
  if (Number(comment.user_id) !== Number(user.id) && !['admin', 'moderator'].includes(user.role)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  await db.withTransaction(async (conn) => {
    await conn.execute('UPDATE comments SET is_deleted = 1 WHERE id = ?', [commentId]);
    await conn.execute('UPDATE articles SET comments_count = GREATEST(0, comments_count - 1) WHERE id = ?', [
      comment.article_id,
    ]);
  });

  return { deleted: true };
}

async function addReply(userId, commentId, content) {
  const cleaned = (content || '').trim();
  if (!cleaned) throw new AppError('Reply cannot be empty.', 400, 'EMPTY_REPLY');

  const parent = await db.queryOne(
    `SELECT c.id, c.user_id, c.article_id, a.slug, a.title
     FROM comments c JOIN articles a ON a.id = c.article_id WHERE c.id = ? AND c.is_deleted = 0`,
    [commentId]
  );
  if (!parent) throw new AppError('Comment not found.', 404, 'NOT_FOUND');

  const res = await db.query(
    'INSERT INTO comment_replies (comment_id, user_id, content) VALUES (?, ?, ?)',
    [commentId, userId, cleaned]
  );

  const actor = await db.queryOne('SELECT full_name FROM users WHERE id = ?', [userId]);
  await createNotification({
    userId: parent.user_id,
    actorId: userId,
    type: 'reply',
    entityType: 'comment',
    entityId: commentId,
    message: `${actor.full_name} replied to your response on "${parent.title}".`,
    link: `/story/${parent.slug}`,
  });

  return db.queryOne(
    `SELECT r.*, u.username, u.full_name, u.avatar_url, u.is_verified
     FROM comment_replies r JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
    [res.insertId]
  );
}

async function deleteReply(user, replyId) {
  const reply = await db.queryOne('SELECT * FROM comment_replies WHERE id = ?', [replyId]);
  if (!reply) throw new AppError('Reply not found.', 404, 'NOT_FOUND');
  if (Number(reply.user_id) !== Number(user.id) && !['admin', 'moderator'].includes(user.role)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  await db.query('UPDATE comment_replies SET is_deleted = 1 WHERE id = ?', [replyId]);
  return { deleted: true };
}

async function submitReport(userId, payload) {
  const { target_type, target_id, reason, details } = payload;
  if (!['article', 'comment', 'user', 'publication'].includes(target_type)) {
    throw new AppError('Invalid report target type.', 400, 'INVALID_TARGET');
  }
  const validReason = ['spam', 'harassment', 'misinformation', 'plagiarism', 'hate_speech', 'other'].includes(reason)
    ? reason
    : 'other';

  const res = await db.query(
    `INSERT INTO reports (reporter_id, target_type, target_id, reason, details) VALUES (?, ?, ?, ?, ?)`,
    [userId, target_type, target_id, validReason, details ? details.trim().slice(0, 1000) : null]
  );
  return { id: res.insertId, status: 'open' };
}

module.exports = {
  clapArticle,
  addBookmark,
  removeBookmark,
  getBookmarks,
  updateReadingProgress,
  getReadingHistory,
  clearReadingHistory,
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
