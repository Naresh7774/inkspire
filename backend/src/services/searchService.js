const db = require('../config/db');
const { parsePagination } = require('../utils/helpers');

async function getSuggestions(q) {
  const term = (q || '').trim();
  if (!term) return { articles: [], authors: [], publications: [], topics: [] };
  const like = `%${term}%`;

  const [articles, authors, publications, topics] = await Promise.all([
    db.query(
      `SELECT id, title, slug, reading_time_minutes
       FROM articles
       WHERE status = 'published' AND (title LIKE ? OR subtitle LIKE ?)
       ORDER BY claps_count DESC
       LIMIT 4`,
      [like, like]
    ),
    db.query(
      `SELECT id, username, full_name, avatar_url, is_verified
       FROM users
       WHERE is_suspended = 0 AND (full_name LIKE ? OR username LIKE ?)
       LIMIT 4`,
      [like, like]
    ),
    db.query(
      `SELECT id, name, slug, logo_url
       FROM publications
       WHERE is_suspended = 0 AND (name LIKE ? OR tagline LIKE ?)
       LIMIT 3`,
      [like, like]
    ),
    db.query(
      `SELECT id, name, slug, usage_count
       FROM tags
       WHERE name LIKE ?
       ORDER BY usage_count DESC
       LIMIT 5`,
      [like]
    ),
  ]);

  return { articles, authors, publications, topics };
}

async function searchAll(query, viewer = null) {
  const q = (query.q || '').trim();
  const type = query.type || 'all';
  const category = query.category || null;
  const sort = query.sort || 'relevance';
  const { page, limit, offset } = parsePagination(query, 10);

  if (!q && !category) {
    return { articles: [], authors: [], publications: [], topics: [], page, limit };
  }

  const like = `%${q}%`;
  const results = {};

  if (type === 'all' || type === 'articles') {
    const where = ["a.status = 'published'", 'u.is_suspended = 0'];
    const params = [];

    if (q) {
      where.push('(a.title LIKE ? OR a.subtitle LIKE ? OR a.excerpt LIKE ? OR u.full_name LIKE ?)');
      params.push(like, like, like, like);
    }
    if (category) {
      where.push('c.slug = ?');
      params.push(category);
    }

    const orderBy =
      sort === 'latest'
        ? 'a.published_at DESC'
        : sort === 'claps'
        ? 'a.claps_count DESC, a.published_at DESC'
        : '(CASE WHEN a.title LIKE ? THEN 20 ELSE 0 END + a.claps_count * 0.2) DESC, a.published_at DESC';

    const orderParams = sort === 'relevance' ? [like] : [];
    const bmSelect = viewer
      ? `, EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id = ? AND b.article_id = a.id) AS is_bookmarked`
      : ', 0 AS is_bookmarked';
    const bmParams = viewer ? [viewer.id] : [];

    results.articles = await db.query(
      `SELECT a.id, a.title, a.subtitle, a.slug, a.excerpt, a.cover_image_url, a.published_at,
              a.reading_time_minutes, a.claps_count, a.comments_count, a.visibility,
              u.username AS author_username, u.full_name AS author_name, u.avatar_url AS author_avatar,
              c.name AS category_name, c.slug AS category_slug,
              p.name AS publication_name, p.slug AS publication_slug
              ${bmSelect}
       FROM articles a
       JOIN users u ON u.id = a.author_id
       LEFT JOIN categories c ON c.id = a.category_id
       LEFT JOIN publications p ON p.id = a.publication_id
       WHERE ${where.join(' AND ')}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...bmParams, ...params, ...orderParams, limit, offset]
    );
  }

  if (type === 'all' || type === 'authors') {
    results.authors = await db.query(
      `SELECT u.id, u.username, u.full_name, u.bio, u.avatar_url, u.is_verified,
              (SELECT COUNT(*) FROM follows WHERE following_id = u.id) AS followers_count,
              (SELECT COUNT(*) FROM articles WHERE author_id = u.id AND status = 'published') AS articles_count
       FROM users u
       WHERE u.is_suspended = 0 AND (u.full_name LIKE ? OR u.username LIKE ? OR u.bio LIKE ?)
       ORDER BY followers_count DESC
       LIMIT ? OFFSET ?`,
      [like, like, like, limit, offset]
    );
  }

  if (type === 'all' || type === 'publications') {
    results.publications = await db.query(
      `SELECT p.*, u.username AS owner_username, u.full_name AS owner_name,
              (SELECT COUNT(*) FROM articles WHERE publication_id = p.id AND status = 'published') AS articles_count,
              (SELECT COUNT(*) FROM publication_members WHERE publication_id = p.id AND status = 'active') AS members_count
       FROM publications p
       JOIN users u ON u.id = p.owner_id
       WHERE p.is_suspended = 0 AND (p.name LIKE ? OR p.tagline LIKE ? OR p.description LIKE ?)
       ORDER BY articles_count DESC
       LIMIT ? OFFSET ?`,
      [like, like, like, limit, offset]
    );
  }

  if (type === 'all' || type === 'topics') {
    const [tags, cats] = await Promise.all([
      db.query(
        `SELECT id, name, slug, usage_count, 'tag' AS kind FROM tags WHERE name LIKE ? ORDER BY usage_count DESC LIMIT ?`,
        [like, limit]
      ),
      db.query(
        `SELECT id, name, slug, description, 'category' AS kind FROM categories WHERE name LIKE ? OR description LIKE ? LIMIT ?`,
        [like, like, limit]
      ),
    ]);
    results.topics = [...cats, ...tags];
  }

  return { ...results, q, type, page, limit };
}

module.exports = {
  getSuggestions,
  searchAll,
};
