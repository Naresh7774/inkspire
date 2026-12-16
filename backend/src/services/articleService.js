const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const {
  sanitizeArticleHtml,
  calculateReadingTime,
  buildExcerpt,
  makeSlug,
  parsePagination,
  safeJsonParse,
} = require('../utils/helpers');

async function ensureUniqueSlug(desiredSlug, excludeArticleId = null) {
  let candidate = makeSlug(desiredSlug || 'untitled-story', false);
  const querySql = excludeArticleId
    ? 'SELECT id FROM articles WHERE slug = ? AND id != ?'
    : 'SELECT id FROM articles WHERE slug = ?';
  const params = excludeArticleId ? [candidate, excludeArticleId] : [candidate];
  const existing = await db.queryOne(querySql, params);
  if (!existing) return candidate;
  return makeSlug(candidate, true);
}

async function syncArticleTags(conn, articleId, tagNames = []) {
  const cleaned = [...new Set(
    (Array.isArray(tagNames) ? tagNames : [])
      .map((t) => String(t).trim().slice(0, 50))
      .filter(Boolean)
  )].slice(0, 5);

  await conn.execute('DELETE FROM article_tags WHERE article_id = ?', [articleId]);

  for (const name of cleaned) {
    const slug = makeSlug(name, false);
    if (!slug) continue;
    await conn.execute(
      `INSERT INTO tags (name, slug, usage_count) VALUES (?, ?, 1)
       ON DUPLICATE KEY UPDATE usage_count = usage_count + 1`,
      [name, slug]
    );
    const [tagRows] = await conn.execute('SELECT id FROM tags WHERE slug = ?', [slug]);
    if (tagRows[0]) {
      await conn.execute(
        'INSERT IGNORE INTO article_tags (article_id, tag_id) VALUES (?, ?)',
        [articleId, tagRows[0].id]
      );
    }
  }
}

async function createVersionSnapshot(conn, articleId, userId, title, subtitle, contentHtml, contentJson) {
  const [maxRow] = await conn.execute(
    'SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM article_versions WHERE article_id = ?',
    [articleId]
  );
  const nextVer = (maxRow[0]?.max_ver || 0) + 1;
  await conn.execute(
    `INSERT INTO article_versions (article_id, version_number, title, subtitle, content_html, content_json, saved_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [articleId, nextVer, title, subtitle || null, contentHtml, contentJson ? JSON.stringify(contentJson) : null, userId]
  );
}

async function attachTagsToArticles(articles) {
  if (!articles.length) return [];
  const ids = articles.map((a) => a.id);
  const placeholders = ids.map(() => '?').join(',');
  const tagRows = await db.query(
    `SELECT at.article_id, t.id, t.name, t.slug
     FROM article_tags at
     JOIN tags t ON t.id = at.tag_id
     WHERE at.article_id IN (${placeholders})`,
    ids
  );

  const map = new Map();
  for (const row of tagRows) {
    if (!map.has(row.article_id)) map.set(row.article_id, []);
    map.get(row.article_id).push({ id: row.id, name: row.name, slug: row.slug });
  }

  return articles.map((a) => ({
    ...a,
    tags: map.get(a.id) || [],
    is_featured: Boolean(a.is_featured),
    is_bookmarked: Boolean(a.is_bookmarked),
  }));
}

async function createArticle(authorId, payload) {
  const title = (payload.title || 'Untitled Story').trim();
  const subtitle = payload.subtitle ? payload.subtitle.trim() : null;
  const contentHtml = sanitizeArticleHtml(payload.content_html || '<p></p>');
  const contentJson = payload.content_json || null;
  const readingTime = calculateReadingTime(contentHtml);
  const excerpt = buildExcerpt(contentHtml, subtitle);
  const slug = await ensureUniqueSlug(payload.slug || title);

  let status = ['draft', 'scheduled', 'published'].includes(payload.status) ? payload.status : 'draft';
  let publishedAt = null;
  let scheduledAt = null;

  if (status === 'published') {
    publishedAt = new Date();
  } else if (status === 'scheduled') {
    if (!payload.scheduled_at) {
      throw new AppError('Scheduled publish date/time is required.', 400, 'SCHEDULE_DATE_REQUIRED');
    }
    scheduledAt = new Date(payload.scheduled_at);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
      throw new AppError('Scheduled time must be in the future.', 400, 'INVALID_SCHEDULE_DATE');
    }
  }

  const visibility = ['public', 'members_only', 'unlisted'].includes(payload.visibility)
    ? payload.visibility
    : 'public';

  const articleId = await db.withTransaction(async (conn) => {
    const [result] = await conn.execute(
      `INSERT INTO articles (
        author_id, publication_id, category_id, title, subtitle, slug,
        content_html, content_json, excerpt, cover_image_url,
        status, visibility, scheduled_at, published_at, reading_time_minutes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        authorId,
        payload.publication_id || null,
        payload.category_id || null,
        title,
        subtitle,
        slug,
        contentHtml,
        contentJson ? JSON.stringify(contentJson) : null,
        excerpt,
        payload.cover_image_url || null,
        status,
        visibility,
        scheduledAt,
        publishedAt,
        readingTime,
      ]
    );
    const id = result.insertId;
    await syncArticleTags(conn, id, payload.tags);
    await createVersionSnapshot(conn, id, authorId, title, subtitle, contentHtml, contentJson);
    return id;
  });

  return getArticleForEdit(articleId, authorId);
}

async function updateArticle(articleId, userId, payload) {
  const existing = await db.queryOne('SELECT * FROM articles WHERE id = ?', [articleId]);
  if (!existing) throw new AppError('Article not found.', 404, 'ARTICLE_NOT_FOUND');

  if (Number(existing.author_id) !== Number(userId)) {
    const pubEditor = existing.publication_id
      ? await db.queryOne(
          `SELECT id FROM publication_members WHERE publication_id = ? AND user_id = ? AND role IN ('owner', 'editor') AND status = 'active'`,
          [existing.publication_id, userId]
        )
      : null;
    if (!pubEditor) {
      throw new AppError('You do not have permission to edit this story.', 403, 'FORBIDDEN');
    }
  }

  const title = payload.title !== undefined ? (payload.title.trim() || 'Untitled Story') : existing.title;
  const subtitle = payload.subtitle !== undefined ? (payload.subtitle?.trim() || null) : existing.subtitle;
  const contentHtml = payload.content_html !== undefined ? sanitizeArticleHtml(payload.content_html) : existing.content_html;
  const contentJson = payload.content_json !== undefined ? payload.content_json : safeJsonParse(existing.content_json, null);
  const readingTime = calculateReadingTime(contentHtml);
  const excerpt = buildExcerpt(contentHtml, subtitle);

  let slug = existing.slug;
  if (payload.slug && payload.slug.trim() !== existing.slug) {
    slug = await ensureUniqueSlug(payload.slug.trim(), articleId);
  } else if (existing.status === 'draft' && payload.title && !payload.slug && existing.slug.startsWith('untitled-story')) {
    slug = await ensureUniqueSlug(title, articleId);
  }

  let status = existing.status;
  let publishedAt = existing.published_at;
  let scheduledAt = existing.scheduled_at;

  if (payload.status && ['draft', 'scheduled', 'published', 'archived'].includes(payload.status)) {
    status = payload.status;
    if (status === 'published' && !publishedAt) {
      publishedAt = new Date();
      scheduledAt = null;
    } else if (status === 'scheduled') {
      scheduledAt = payload.scheduled_at ? new Date(payload.scheduled_at) : scheduledAt;
      if (!scheduledAt || Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) {
        throw new AppError('Scheduled time must be in the future.', 400, 'INVALID_SCHEDULE_DATE');
      }
    } else if (status === 'draft') {
      scheduledAt = null;
    }
  }

  const visibility = ['public', 'members_only', 'unlisted'].includes(payload.visibility)
    ? payload.visibility
    : existing.visibility;

  await db.withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE articles SET
        publication_id = ?, category_id = ?, title = ?, subtitle = ?, slug = ?,
        content_html = ?, content_json = ?, excerpt = ?, cover_image_url = ?,
        status = ?, visibility = ?, scheduled_at = ?, published_at = ?, reading_time_minutes = ?
       WHERE id = ?`,
      [
        payload.publication_id !== undefined ? (payload.publication_id || null) : existing.publication_id,
        payload.category_id !== undefined ? (payload.category_id || null) : existing.category_id,
        title,
        subtitle,
        slug,
        contentHtml,
        contentJson ? JSON.stringify(contentJson) : null,
        excerpt,
        payload.cover_image_url !== undefined ? (payload.cover_image_url || null) : existing.cover_image_url,
        status,
        visibility,
        scheduledAt,
        publishedAt,
        readingTime,
        articleId,
      ]
    );

    if (payload.tags !== undefined) {
      await syncArticleTags(conn, articleId, payload.tags);
    }

    if (!payload.autosave || payload.save_version) {
      await createVersionSnapshot(conn, articleId, userId, title, subtitle, contentHtml, contentJson);
    }
  });

  return getArticleForEdit(articleId, userId);
}

async function getArticleForEdit(articleId, userId) {
  const article = await db.queryOne('SELECT * FROM articles WHERE id = ?', [articleId]);
  if (!article) throw new AppError('Article not found.', 404, 'ARTICLE_NOT_FOUND');

  if (Number(article.author_id) !== Number(userId)) {
    const pubEditor = article.publication_id
      ? await db.queryOne(
          `SELECT id FROM publication_members WHERE publication_id = ? AND user_id = ? AND role IN ('owner', 'editor') AND status = 'active'`,
          [article.publication_id, userId]
        )
      : null;
    if (!pubEditor) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
  }

  const tags = await db.query(
    `SELECT t.id, t.name, t.slug FROM article_tags at JOIN tags t ON t.id = at.tag_id WHERE at.article_id = ?`,
    [articleId]
  );

  return {
    ...article,
    content_json: safeJsonParse(article.content_json, null),
    tags,
  };
}

async function getVersions(articleId, userId) {
  const article = await db.queryOne('SELECT id, author_id FROM articles WHERE id = ?', [articleId]);
  if (!article) throw new AppError('Article not found.', 404, 'ARTICLE_NOT_FOUND');
  if (Number(article.author_id) !== Number(userId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  return db.query(
    `SELECT v.id, v.version_number, v.title, v.subtitle, v.created_at, u.full_name AS saved_by_name
     FROM article_versions v
     JOIN users u ON u.id = v.saved_by
     WHERE v.article_id = ?
     ORDER BY v.version_number DESC
     LIMIT 30`,
    [articleId]
  );
}

async function restoreVersion(articleId, versionId, userId) {
  const article = await db.queryOne('SELECT id, author_id FROM articles WHERE id = ?', [articleId]);
  if (!article) throw new AppError('Article not found.', 404, 'ARTICLE_NOT_FOUND');
  if (Number(article.author_id) !== Number(userId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  const version = await db.queryOne(
    'SELECT * FROM article_versions WHERE id = ? AND article_id = ?',
    [versionId, articleId]
  );
  if (!version) throw new AppError('Version not found.', 404, 'NOT_FOUND');

  return updateArticle(articleId, userId, {
    title: version.title,
    subtitle: version.subtitle,
    content_html: version.content_html,
    content_json: safeJsonParse(version.content_json, null),
    save_version: true,
  });
}

async function deleteArticle(articleId, user) {
  const article = await db.queryOne('SELECT id, author_id FROM articles WHERE id = ?', [articleId]);
  if (!article) throw new AppError('Article not found.', 404, 'ARTICLE_NOT_FOUND');

  if (Number(article.author_id) !== Number(user.id) && user.role !== 'admin') {
    throw new AppError('You do not have permission to delete this article.', 403, 'FORBIDDEN');
  }

  await db.query('DELETE FROM articles WHERE id = ?', [articleId]);
  return { deleted: true };
}

async function getMyStories(userId, query) {
  const { page, limit, offset } = parsePagination(query, 20);
  const status = query.status && ['draft', 'scheduled', 'published', 'archived', 'rejected'].includes(query.status)
    ? query.status
    : null;

  const where = ['a.author_id = ?'];
  const params = [userId];
  if (status) {
    where.push('a.status = ?');
    params.push(status);
  }

  const rows = await db.query(
    `SELECT a.id, a.title, a.subtitle, a.slug, a.excerpt, a.cover_image_url, a.status, a.visibility,
            a.scheduled_at, a.published_at, a.reading_time_minutes, a.views_count, a.claps_count,
            a.comments_count, a.bookmarks_count, a.updated_at, a.created_at,
            c.name AS category_name, c.slug AS category_slug,
            p.name AS publication_name, p.slug AS publication_slug
     FROM articles a
     LEFT JOIN categories c ON c.id = a.category_id
     LEFT JOIN publications p ON p.id = a.publication_id
     WHERE ${where.join(' AND ')}
     ORDER BY a.updated_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const countRow = await db.queryOne(
    `SELECT COUNT(*) AS total FROM articles a WHERE ${where.join(' AND ')}`,
    params
  );

  const countsByStatus = await db.query(
    `SELECT status, COUNT(*) AS count FROM articles WHERE author_id = ? GROUP BY status`,
    [userId]
  );

  return {
    items: await attachTagsToArticles(rows),
    total: countRow.total,
    page,
    limit,
    counts: Object.fromEntries(countsByStatus.map((r) => [r.status, r.count])),
  };
}

async function getFeed(query, viewer = null) {
  const { page, limit, offset } = parsePagination(query, 10);
  const tab = query.tab || (viewer ? 'for_you' : 'featured');
  const categorySlug = query.category || null;
  const tagSlug = query.tag || null;
  const authorUsername = query.author || null;
  const publicationSlug = query.publication || null;

  const where = ["a.status = 'published'", "a.visibility IN ('public', 'members_only')", 'u.is_suspended = 0'];
  const params = [];
  const joins = [
    'JOIN users u ON u.id = a.author_id',
    'LEFT JOIN categories c ON c.id = a.category_id',
    'LEFT JOIN publications p ON p.id = a.publication_id',
  ];

  if (categorySlug) {
    where.push('c.slug = ?');
    params.push(categorySlug);
  }
  if (tagSlug) {
    joins.push('JOIN article_tags atf ON atf.article_id = a.id JOIN tags tf ON tf.id = atf.tag_id');
    where.push('tf.slug = ?');
    params.push(tagSlug);
  }
  if (authorUsername) {
    where.push('u.username = ?');
    params.push(authorUsername.toLowerCase());
  }
  if (publicationSlug) {
    where.push('p.slug = ?');
    params.push(publicationSlug);
  }

  let orderBy = 'a.published_at DESC';
  let extraSelect = '';

  if (tab === 'following') {
    if (!viewer) {
      return { items: [], total: 0, page, limit, hasMore: false };
    }
    where.push('EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = a.author_id)');
    params.push(viewer.id);
    orderBy = 'a.published_at DESC';
  } else if (tab === 'trending') {
    orderBy = '(a.claps_count * 3 + a.comments_count * 5 + a.views_count * 0.2) DESC, a.published_at DESC';
  } else if (tab === 'featured') {
    orderBy = 'a.is_featured DESC, (a.claps_count * 2 + a.views_count * 0.1) DESC, a.published_at DESC';
  } else if (tab === 'for_you' && viewer) {
    const settings = await db.queryOne('SELECT preferred_topics FROM user_settings WHERE user_id = ?', [viewer.id]);
    const preferred = safeJsonParse(settings?.preferred_topics, []);
    const topicBoost = preferred.length
      ? `CASE WHEN c.slug IN (${preferred.map(() => '?').join(',')}) THEN 40 ELSE 0 END`
      : '0';
    extraSelect = `, (
      CASE WHEN EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = a.author_id) THEN 60 ELSE 0 END
      + ${topicBoost}
      + LEAST(50, a.claps_count * 0.1)
    ) AS personal_score`;
    params.unshift(viewer.id, ...preferred);
    orderBy = 'personal_score DESC, a.published_at DESC';
  }

  const bookmarkSelect = viewer
    ? `, EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id = ? AND b.article_id = a.id) AS is_bookmarked`
    : ', 0 AS is_bookmarked';

  const selectParams = viewer ? [viewer.id, ...params] : params;
  // Note: extraSelect params are inside SELECT clause if tab === 'for_you'
  // Rebuild cleanly so placeholder ordering is 100% deterministic:
  const finalSelectParts = [];
  const finalParams = [];

  if (tab === 'for_you' && viewer) {
    const settings = await db.queryOne('SELECT preferred_topics FROM user_settings WHERE user_id = ?', [viewer.id]);
    const preferred = safeJsonParse(settings?.preferred_topics, []);
    const topicBoost = preferred.length
      ? `CASE WHEN c.slug IN (${preferred.map(() => '?').join(',')}) THEN 40 ELSE 0 END`
      : '0';
    finalSelectParts.push(`(
      CASE WHEN EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = a.author_id) THEN 60 ELSE 0 END
      + ${topicBoost}
      + LEAST(50, a.claps_count * 0.1)
    ) AS personal_score`);
    finalParams.push(viewer.id, ...preferred);
  }

  if (viewer) {
    finalSelectParts.push('EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id = ? AND b.article_id = a.id) AS is_bookmarked');
    finalParams.push(viewer.id);
  } else {
    finalSelectParts.push('0 AS is_bookmarked');
  }

  // Recompute where params cleanly without the earlier unshift
  const cleanWhere = ["a.status = 'published'", "a.visibility IN ('public', 'members_only')", 'u.is_suspended = 0'];
  const whereParams = [];
  if (categorySlug) { cleanWhere.push('c.slug = ?'); whereParams.push(categorySlug); }
  if (tagSlug) { cleanWhere.push('tf.slug = ?'); whereParams.push(tagSlug); }
  if (authorUsername) { cleanWhere.push('u.username = ?'); whereParams.push(authorUsername.toLowerCase()); }
  if (publicationSlug) { cleanWhere.push('p.slug = ?'); whereParams.push(publicationSlug); }
  if (tab === 'following' && viewer) {
    cleanWhere.push('EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = a.author_id)');
    whereParams.push(viewer.id);
  }

  const sql = `
    SELECT DISTINCT a.id, a.title, a.subtitle, a.slug, a.excerpt, a.cover_image_url,
           a.visibility, a.is_featured, a.published_at, a.reading_time_minutes,
           a.views_count, a.claps_count, a.comments_count, a.bookmarks_count,
           u.id AS author_id, u.username AS author_username, u.full_name AS author_name,
           u.avatar_url AS author_avatar, u.is_verified AS author_verified,
           c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
           p.id AS publication_id, p.name AS publication_name, p.slug AS publication_slug, p.logo_url AS publication_logo,
           ${finalSelectParts.join(', ')}
    FROM articles a
    ${joins.join('\n')}
    WHERE ${cleanWhere.join(' AND ')}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `;

  const rows = await db.query(sql, [...finalParams, ...whereParams, limit, offset]);

  const countSql = `
    SELECT COUNT(DISTINCT a.id) AS total
    FROM articles a
    ${joins.join('\n')}
    WHERE ${cleanWhere.join(' AND ')}
  `;
  const totalRow = await db.queryOne(countSql, whereParams);
  const total = totalRow?.total || 0;

  return {
    items: await attachTagsToArticles(rows),
    total,
    page,
    limit,
    hasMore: offset + rows.length < total,
  };
}

async function getArticleBySlug(slug, viewer = null) {
  const article = await db.queryOne(
    `SELECT a.*,
            u.username AS author_username, u.full_name AS author_name, u.bio AS author_bio,
            u.avatar_url AS author_avatar, u.is_verified AS author_verified,
            (SELECT COUNT(*) FROM follows WHERE following_id = u.id) AS author_followers_count,
            c.name AS category_name, c.slug AS category_slug,
            p.name AS publication_name, p.slug AS publication_slug, p.tagline AS publication_tagline, p.logo_url AS publication_logo
     FROM articles a
     JOIN users u ON u.id = a.author_id
     LEFT JOIN categories c ON c.id = a.category_id
     LEFT JOIN publications p ON p.id = a.publication_id
     WHERE a.slug = ?`,
    [slug]
  );

  if (!article) {
    throw new AppError('Story not found.', 404, 'ARTICLE_NOT_FOUND');
  }

  const isOwnerOrAdmin = viewer && (Number(viewer.id) === Number(article.author_id) || viewer.role === 'admin');
  if (article.status !== 'published' && !isOwnerOrAdmin) {
    throw new AppError('This story is not published.', 404, 'ARTICLE_NOT_FOUND');
  }

  if (article.status === 'published') {
    await db.query('UPDATE articles SET views_count = views_count + 1 WHERE id = ?', [article.id]);
    article.views_count += 1;

    if (viewer) {
      const settings = await db.queryOne('SELECT show_reading_history FROM user_settings WHERE user_id = ?', [viewer.id]);
      if (!settings || settings.show_reading_history) {
        await db.query(
          `INSERT INTO reading_history (user_id, article_id, progress_percent, read_count, last_read_at)
           VALUES (?, ?, 15, 1, NOW())
           ON DUPLICATE KEY UPDATE read_count = read_count + 1, last_read_at = NOW()`,
          [viewer.id, article.id]
        );
      }
    }
  }

  let isLocked = false;
  let contentHtml = article.content_html;
  if (
    article.visibility === 'members_only' &&
    !isOwnerOrAdmin &&
    (!viewer || viewer.membership_tier !== 'premium')
  ) {
    isLocked = true;
    const paragraphs = contentHtml.split('</p>');
    contentHtml = paragraphs.slice(0, Math.max(1, Math.ceil(paragraphs.length * 0.3))).join('</p>') + '</p>';
  }

  const tags = await db.query(
    `SELECT t.id, t.name, t.slug FROM article_tags at JOIN tags t ON t.id = at.tag_id WHERE at.article_id = ?`,
    [article.id]
  );

  let myClaps = 0;
  let isBookmarked = false;
  let isFollowingAuthor = false;
  if (viewer) {
    const clapRow = await db.queryOne('SELECT count FROM claps WHERE article_id = ? AND user_id = ?', [article.id, viewer.id]);
    myClaps = clapRow?.count || 0;
    const bmRow = await db.queryOne('SELECT id FROM bookmarks WHERE article_id = ? AND user_id = ?', [article.id, viewer.id]);
    isBookmarked = Boolean(bmRow);
    const followRow = await db.queryOne('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?', [viewer.id, article.author_id]);
    isFollowingAuthor = Boolean(followRow);
  }

  const highlights = await db.query(
    `SELECT h.id, h.selected_text, h.note, h.is_public, h.created_at, h.user_id,
            u.username, u.full_name, u.avatar_url
     FROM highlights h
     JOIN users u ON u.id = h.user_id
     WHERE h.article_id = ? AND (h.is_public = 1 ${viewer ? 'OR h.user_id = ?' : ''})
     ORDER BY h.created_at DESC`,
    viewer ? [article.id, viewer.id] : [article.id]
  );

  const relatedRaw = await db.query(
    `SELECT a.id, a.title, a.subtitle, a.slug, a.cover_image_url, a.published_at,
            a.reading_time_minutes, a.claps_count, a.visibility,
            u.username AS author_username, u.full_name AS author_name, u.avatar_url AS author_avatar,
            c.name AS category_name, c.slug AS category_slug
     FROM articles a
     JOIN users u ON u.id = a.author_id
     LEFT JOIN categories c ON c.id = a.category_id
     WHERE a.status = 'published' AND a.id != ? AND (a.category_id = ? OR a.author_id = ?)
     ORDER BY a.claps_count DESC, a.published_at DESC
     LIMIT 4`,
    [article.id, article.category_id || 0, article.author_id]
  );

  return {
    ...article,
    content_html: contentHtml,
    content_json: isLocked ? null : safeJsonParse(article.content_json, null),
    is_locked: isLocked,
    is_featured: Boolean(article.is_featured),
    author_verified: Boolean(article.author_verified),
    tags,
    my_claps: myClaps,
    is_bookmarked: isBookmarked,
    is_following_author: isFollowingAuthor,
    highlights,
    related_articles: relatedRaw,
  };
}

async function getCategories() {
  return db.query(
    `SELECT c.*, (SELECT COUNT(*) FROM articles a WHERE a.category_id = c.id AND a.status = 'published') AS stories_count
     FROM categories c
     ORDER BY c.display_order ASC, c.name ASC`
  );
}

async function getRecommendedTags(limit = 12) {
  return db.query(
    `SELECT id, name, slug, usage_count FROM tags ORDER BY usage_count DESC, name ASC LIMIT ?`,
    [Math.min(30, Math.max(1, parseInt(limit, 10) || 12))]
  );
}

module.exports = {
  createArticle,
  updateArticle,
  getArticleForEdit,
  getVersions,
  restoreVersion,
  deleteArticle,
  getMyStories,
  getFeed,
  getArticleBySlug,
  getCategories,
  getRecommendedTags,
};
