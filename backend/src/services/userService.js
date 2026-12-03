const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { safeJsonParse, parsePagination } = require('../utils/helpers');
const { createNotification } = require('./notificationService');

async function getProfileByUsername(username, viewerId = null) {
  const user = await db.queryOne(
    `SELECT u.id, u.username, u.full_name, u.bio, u.avatar_url, u.cover_url, u.social_links,
            u.membership_tier, u.is_verified, u.created_at,
            (SELECT COUNT(*) FROM follows WHERE following_id = u.id) AS followers_count,
            (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) AS following_count,
            (SELECT COUNT(*) FROM articles WHERE author_id = u.id AND status = 'published') AS articles_count
     FROM users u
     WHERE u.username = ? AND u.is_suspended = 0`,
    [username.toLowerCase()]
  );

  if (!user) {
    throw new AppError('Author not found.', 404, 'USER_NOT_FOUND');
  }

  let isFollowing = false;
  if (viewerId && Number(viewerId) !== Number(user.id)) {
    const follow = await db.queryOne(
      'SELECT id FROM follows WHERE follower_id = ? AND following_id = ?',
      [viewerId, user.id]
    );
    isFollowing = Boolean(follow);
  }

  const publications = await db.query(
    `SELECT p.id, p.name, p.slug, p.tagline, p.logo_url, p.is_verified, pm.role
     FROM publication_members pm
     JOIN publications p ON p.id = pm.publication_id
     WHERE pm.user_id = ? AND pm.status = 'active' AND p.is_suspended = 0`,
    [user.id]
  );

  return {
    ...user,
    is_verified: Boolean(user.is_verified),
    social_links: safeJsonParse(user.social_links, {}),
    is_following: isFollowing,
    publications,
  };
}

async function updateProfile(userId, payload) {
  const { full_name, username, bio, social_links } = payload;

  if (username) {
    const cleaned = username.trim().toLowerCase();
    const conflict = await db.queryOne(
      'SELECT id FROM users WHERE username = ? AND id != ?',
      [cleaned, userId]
    );
    if (conflict) {
      throw new AppError('That username is already taken.', 409, 'USERNAME_IN_USE');
    }
  }

  const current = await db.queryOne('SELECT * FROM users WHERE id = ?', [userId]);
  if (!current) throw new AppError('User not found.', 404, 'NOT_FOUND');

  const nextFullName = full_name !== undefined ? full_name.trim() : current.full_name;
  const nextUsername = username !== undefined ? username.trim().toLowerCase() : current.username;
  const nextBio = bio !== undefined ? bio.trim() : current.bio;
  const nextSocial = social_links !== undefined
    ? JSON.stringify(social_links)
    : (typeof current.social_links === 'string' ? current.social_links : JSON.stringify(current.social_links || {}));

  await db.query(
    `UPDATE users SET full_name = ?, username = ?, bio = ?, social_links = ? WHERE id = ?`,
    [nextFullName, nextUsername, nextBio, nextSocial, userId]
  );

  const updated = await db.queryOne(
    `SELECT id, username, email, full_name, bio, avatar_url, cover_url, social_links, role, membership_tier, is_verified, created_at
     FROM users WHERE id = ?`,
    [userId]
  );
  return {
    ...updated,
    is_verified: Boolean(updated.is_verified),
    social_links: safeJsonParse(updated.social_links, {}),
  };
}

async function updateAvatar(userId, url) {
  await db.query('UPDATE users SET avatar_url = ? WHERE id = ?', [url, userId]);
  return { avatar_url: url };
}

async function updateCover(userId, url) {
  await db.query('UPDATE users SET cover_url = ? WHERE id = ?', [url, userId]);
  return { cover_url: url };
}

async function getSettings(userId) {
  let settings = await db.queryOne('SELECT * FROM user_settings WHERE user_id = ?', [userId]);
  if (!settings) {
    await db.query('INSERT IGNORE INTO user_settings (user_id, preferred_topics) VALUES (?, ?)', [userId, '[]']);
    settings = await db.queryOne('SELECT * FROM user_settings WHERE user_id = ?', [userId]);
  }
  return {
    ...settings,
    preferred_topics: safeJsonParse(settings.preferred_topics, []),
  };
}

async function updateSettings(userId, body) {
  const current = await getSettings(userId);
  const fields = {
    email_notifications: body.email_notifications ?? current.email_notifications,
    push_notifications: body.push_notifications ?? current.push_notifications,
    notify_follows: body.notify_follows ?? current.notify_follows,
    notify_claps: body.notify_claps ?? current.notify_claps,
    notify_comments: body.notify_comments ?? current.notify_comments,
    notify_publications: body.notify_publications ?? current.notify_publications,
    show_reading_history: body.show_reading_history ?? current.show_reading_history,
    allow_highlights: body.allow_highlights ?? current.allow_highlights,
    preferred_topics: JSON.stringify(body.preferred_topics ?? current.preferred_topics ?? []),
    theme_preference: body.theme_preference ?? current.theme_preference,
  };

  await db.query(
    `UPDATE user_settings SET
      email_notifications = ?, push_notifications = ?, notify_follows = ?,
      notify_claps = ?, notify_comments = ?, notify_publications = ?,
      show_reading_history = ?, allow_highlights = ?, preferred_topics = ?, theme_preference = ?
     WHERE user_id = ?`,
    [
      fields.email_notifications ? 1 : 0,
      fields.push_notifications ? 1 : 0,
      fields.notify_follows ? 1 : 0,
      fields.notify_claps ? 1 : 0,
      fields.notify_comments ? 1 : 0,
      fields.notify_publications ? 1 : 0,
      fields.show_reading_history ? 1 : 0,
      fields.allow_highlights ? 1 : 0,
      fields.preferred_topics,
      fields.theme_preference,
      userId,
    ]
  );

  return getSettings(userId);
}

async function followUser(followerId, targetId) {
  if (Number(followerId) === Number(targetId)) {
    throw new AppError('You cannot follow yourself.', 400, 'SELF_FOLLOW');
  }
  const target = await db.queryOne('SELECT id, username, full_name FROM users WHERE id = ? AND is_suspended = 0', [targetId]);
  if (!target) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  const result = await db.query(
    'INSERT IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)',
    [followerId, targetId]
  );

  if (result.affectedRows > 0) {
    const actor = await db.queryOne('SELECT username, full_name FROM users WHERE id = ?', [followerId]);
    await createNotification({
      userId: targetId,
      actorId: followerId,
      type: 'follow',
      entityType: 'user',
      entityId: followerId,
      message: `${actor.full_name} started following you.`,
      link: `/u/${actor.username}`,
    });
  }

  const countRow = await db.queryOne('SELECT COUNT(*) AS count FROM follows WHERE following_id = ?', [targetId]);
  return { following: true, followers_count: countRow.count };
}

async function unfollowUser(followerId, targetId) {
  await db.query('DELETE FROM follows WHERE follower_id = ? AND following_id = ?', [followerId, targetId]);
  const countRow = await db.queryOne('SELECT COUNT(*) AS count FROM follows WHERE following_id = ?', [targetId]);
  return { following: false, followers_count: countRow.count };
}

async function getFollowers(targetId, query, viewerId = null) {
  const { page, limit, offset } = parsePagination(query, 20);
  const rows = await db.query(
    `SELECT u.id, u.username, u.full_name, u.bio, u.avatar_url, u.is_verified,
            ${viewerId ? `EXISTS(SELECT 1 FROM follows f2 WHERE f2.follower_id = ? AND f2.following_id = u.id)` : '0'} AS is_following
     FROM follows f
     JOIN users u ON u.id = f.follower_id
     WHERE f.following_id = ? AND u.is_suspended = 0
     ORDER BY f.created_at DESC
     LIMIT ? OFFSET ?`,
    viewerId ? [viewerId, targetId, limit, offset] : [targetId, limit, offset]
  );
  const total = await db.queryOne('SELECT COUNT(*) AS total FROM follows WHERE following_id = ?', [targetId]);
  return { items: rows, total: total.total, page, limit };
}

async function getFollowing(targetId, query, viewerId = null) {
  const { page, limit, offset } = parsePagination(query, 20);
  const rows = await db.query(
    `SELECT u.id, u.username, u.full_name, u.bio, u.avatar_url, u.is_verified,
            ${viewerId ? `EXISTS(SELECT 1 FROM follows f2 WHERE f2.follower_id = ? AND f2.following_id = u.id)` : '0'} AS is_following
     FROM follows f
     JOIN users u ON u.id = f.following_id
     WHERE f.follower_id = ? AND u.is_suspended = 0
     ORDER BY f.created_at DESC
     LIMIT ? OFFSET ?`,
    viewerId ? [viewerId, targetId, limit, offset] : [targetId, limit, offset]
  );
  const total = await db.queryOne('SELECT COUNT(*) AS total FROM follows WHERE follower_id = ?', [targetId]);
  return { items: rows, total: total.total, page, limit };
}

async function getRecommendedAuthors(viewerId = null, limit = 5) {
  const params = [];
  let excludeSelf = '';
  let notFollowing = '';
  if (viewerId) {
    excludeSelf = 'AND u.id != ?';
    params.push(viewerId);
    notFollowing = 'AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = u.id)';
    params.push(viewerId);
  }
  params.push(Math.min(12, Math.max(1, parseInt(limit, 10) || 5)));

  return db.query(
    `SELECT u.id, u.username, u.full_name, u.bio, u.avatar_url, u.is_verified,
            (SELECT COUNT(*) FROM follows WHERE following_id = u.id) AS followers_count,
            (SELECT COUNT(*) FROM articles WHERE author_id = u.id AND status = 'published') AS articles_count
     FROM users u
     WHERE u.is_suspended = 0 ${excludeSelf} ${notFollowing}
     ORDER BY followers_count DESC, articles_count DESC
     LIMIT ?`,
    params
  );
}

module.exports = {
  getProfileByUsername,
  updateProfile,
  updateAvatar,
  updateCover,
  getSettings,
  updateSettings,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  getRecommendedAuthors,
};
