const db = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { makeSlug, parsePagination, safeJsonParse } = require('../utils/helpers');
const { createNotification } = require('./notificationService');

async function getAllPublications(query) {
  const { page, limit, offset } = parsePagination(query, 12);
  const rows = await db.query(
    `SELECT p.*, u.username AS owner_username, u.full_name AS owner_name,
            (SELECT COUNT(*) FROM articles WHERE publication_id = p.id AND status = 'published') AS articles_count,
            (SELECT COUNT(*) FROM publication_members WHERE publication_id = p.id AND status = 'active') AS members_count
     FROM publications p
     JOIN users u ON u.id = p.owner_id
     WHERE p.is_suspended = 0
     ORDER BY articles_count DESC, p.created_at DESC
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  const totalRow = await db.queryOne('SELECT COUNT(*) AS total FROM publications WHERE is_suspended = 0');
  return { items: rows, total: totalRow.total, page, limit };
}

async function getMyPublications(userId) {
  const memberships = await db.query(
    `SELECT p.*, pm.role, pm.status AS membership_status, pm.joined_at,
            (SELECT COUNT(*) FROM articles WHERE publication_id = p.id AND status = 'published') AS articles_count,
            (SELECT COUNT(*) FROM publication_submissions WHERE publication_id = p.id AND status = 'pending') AS pending_submissions_count
     FROM publication_members pm
     JOIN publications p ON p.id = pm.publication_id
     WHERE pm.user_id = ? AND p.is_suspended = 0
     ORDER BY FIELD(pm.status, 'pending', 'active', 'declined'), p.created_at DESC`,
    [userId]
  );
  return memberships;
}

async function createPublication(userId, payload) {
  const name = (payload.name || '').trim();
  if (name.length < 2) throw new AppError('Publication name must be at least 2 characters.', 400, 'INVALID_NAME');

  let slug = makeSlug(payload.slug || name, false);
  const existing = await db.queryOne('SELECT id FROM publications WHERE slug = ?', [slug]);
  if (existing) slug = makeSlug(slug, true);

  const pub = await db.withTransaction(async (conn) => {
    const [res] = await conn.execute(
      `INSERT INTO publications (name, slug, tagline, description, logo_url, cover_url, owner_id, social_links)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        slug,
        payload.tagline?.trim() || null,
        payload.description?.trim() || null,
        payload.logo_url || null,
        payload.cover_url || null,
        userId,
        JSON.stringify(payload.social_links || {}),
      ]
    );
    const pubId = res.insertId;
    await conn.execute(
      `INSERT INTO publication_members (publication_id, user_id, role, status, invited_by, joined_at)
       VALUES (?, ?, 'owner', 'active', ?, NOW())`,
      [pubId, userId, userId]
    );
    const [rows] = await conn.execute('SELECT * FROM publications WHERE id = ?', [pubId]);
    return rows[0];
  });

  return pub;
}

async function getPublicationBySlug(slug, viewerId = null) {
  const pub = await db.queryOne(
    `SELECT p.*, u.username AS owner_username, u.full_name AS owner_name, u.avatar_url AS owner_avatar
     FROM publications p
     JOIN users u ON u.id = p.owner_id
     WHERE p.slug = ? AND p.is_suspended = 0`,
    [slug]
  );
  if (!pub) throw new AppError('Publication not found.', 404, 'PUB_NOT_FOUND');

  const members = await db.query(
    `SELECT pm.role, pm.status, pm.joined_at, u.id, u.username, u.full_name, u.bio, u.avatar_url, u.is_verified
     FROM publication_members pm
     JOIN users u ON u.id = pm.user_id
     WHERE pm.publication_id = ? AND pm.status = 'active'
     ORDER BY FIELD(pm.role, 'owner', 'editor', 'writer'), pm.joined_at ASC`,
    [pub.id]
  );

  const articles = await db.query(
    `SELECT a.id, a.title, a.subtitle, a.slug, a.excerpt, a.cover_image_url, a.published_at,
            a.reading_time_minutes, a.claps_count, a.comments_count, a.visibility,
            u.username AS author_username, u.full_name AS author_name, u.avatar_url AS author_avatar,
            c.name AS category_name, c.slug AS category_slug
     FROM articles a
     JOIN users u ON u.id = a.author_id
     LEFT JOIN categories c ON c.id = a.category_id
     WHERE a.publication_id = ? AND a.status = 'published'
     ORDER BY a.published_at DESC
     LIMIT 30`,
    [pub.id]
  );

  let myMembership = null;
  if (viewerId) {
    myMembership = await db.queryOne(
      'SELECT role, status FROM publication_members WHERE publication_id = ? AND user_id = ?',
      [pub.id, viewerId]
    );
  }

  return {
    ...pub,
    social_links: safeJsonParse(pub.social_links, {}),
    members,
    articles,
    my_membership: myMembership,
  };
}

async function requirePubPermission(slug, userId, allowedRoles = ['owner', 'editor']) {
  const pub = await db.queryOne('SELECT * FROM publications WHERE slug = ?', [slug]);
  if (!pub) throw new AppError('Publication not found.', 404, 'PUB_NOT_FOUND');

  const member = await db.queryOne(
    `SELECT * FROM publication_members WHERE publication_id = ? AND user_id = ? AND status = 'active'`,
    [pub.id, userId]
  );
  if (!member || !allowedRoles.includes(member.role)) {
    throw new AppError('You do not have permission in this publication.', 403, 'FORBIDDEN');
  }
  return { pub, member };
}

async function updatePublication(slug, userId, payload) {
  const { pub } = await requirePubPermission(slug, userId, ['owner', 'editor']);
  await db.query(
    `UPDATE publications SET name = ?, tagline = ?, description = ?, logo_url = ?, cover_url = ?, social_links = ? WHERE id = ?`,
    [
      payload.name?.trim() || pub.name,
      payload.tagline !== undefined ? payload.tagline : pub.tagline,
      payload.description !== undefined ? payload.description : pub.description,
      payload.logo_url !== undefined ? payload.logo_url : pub.logo_url,
      payload.cover_url !== undefined ? payload.cover_url : pub.cover_url,
      payload.social_links !== undefined ? JSON.stringify(payload.social_links) : (typeof pub.social_links === 'string' ? pub.social_links : JSON.stringify(pub.social_links || {})),
      pub.id,
    ]
  );
  return getPublicationBySlug(slug, userId);
}

async function inviteMember(slug, inviterId, { identifier, role = 'writer' }) {
  const { pub } = await requirePubPermission(slug, inviterId, ['owner', 'editor']);
  const targetRole = ['editor', 'writer'].includes(role) ? role : 'writer';

  const targetUser = await db.queryOne(
    'SELECT id, username, full_name FROM users WHERE (username = ? OR email = ?) AND is_suspended = 0',
    [identifier.toLowerCase(), identifier.toLowerCase()]
  );
  if (!targetUser) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  await db.query(
    `INSERT INTO publication_members (publication_id, user_id, role, status, invited_by)
     VALUES (?, ?, ?, 'pending', ?)
     ON DUPLICATE KEY UPDATE role = VALUES(role), status = IF(status = 'active', 'active', 'pending'), invited_by = VALUES(invited_by)`,
    [pub.id, targetUser.id, targetRole, inviterId]
  );

  const inviter = await db.queryOne('SELECT full_name FROM users WHERE id = ?', [inviterId]);
  await createNotification({
    userId: targetUser.id,
    actorId: inviterId,
    type: 'pub_invite',
    entityType: 'publication',
    entityId: pub.id,
    message: `${inviter.full_name} invited you to join "${pub.name}" as ${targetRole}.`,
    link: `/publications`,
  });

  return { invited: true, user: targetUser, role: targetRole };
}

async function respondToInvite(slug, userId, accept) {
  const pub = await db.queryOne('SELECT id, name, owner_id FROM publications WHERE slug = ?', [slug]);
  if (!pub) throw new AppError('Publication not found.', 404, 'PUB_NOT_FOUND');

  const membership = await db.queryOne(
    'SELECT * FROM publication_members WHERE publication_id = ? AND user_id = ?',
    [pub.id, userId]
  );
  if (!membership || membership.status !== 'pending') {
    throw new AppError('No pending invitation found.', 404, 'INVITE_NOT_FOUND');
  }

  if (accept) {
    await db.query(
      "UPDATE publication_members SET status = 'active', joined_at = NOW() WHERE id = ?",
      [membership.id]
    );
  } else {
    await db.query("UPDATE publication_members SET status = 'declined' WHERE id = ?", [membership.id]);
  }
  return { status: accept ? 'active' : 'declined' };
}

async function updateMemberRole(slug, actorId, targetUserId, role) {
  const { pub } = await requirePubPermission(slug, actorId, ['owner']);
  if (!['editor', 'writer'].includes(role)) {
    throw new AppError('Invalid role.', 400, 'INVALID_ROLE');
  }
  await db.query(
    "UPDATE publication_members SET role = ? WHERE publication_id = ? AND user_id = ? AND role != 'owner'",
    [role, pub.id, targetUserId]
  );
  return { updated: true };
}

async function removeMember(slug, actorId, targetUserId) {
  const { pub } = await requirePubPermission(slug, actorId, ['owner', 'editor']);
  if (Number(pub.owner_id) === Number(targetUserId)) {
    throw new AppError('Cannot remove the publication owner.', 400, 'CANNOT_REMOVE_OWNER');
  }
  await db.query('DELETE FROM publication_members WHERE publication_id = ? AND user_id = ?', [pub.id, targetUserId]);
  return { removed: true };
}

async function getMembersList(slug, userId) {
  const { pub } = await requirePubPermission(slug, userId, ['owner', 'editor', 'writer']);
  return db.query(
    `SELECT pm.*, u.username, u.full_name, u.avatar_url, u.bio
     FROM publication_members pm
     JOIN users u ON u.id = pm.user_id
     WHERE pm.publication_id = ?
     ORDER BY FIELD(pm.role, 'owner', 'editor', 'writer'), pm.created_at DESC`,
    [pub.id]
  );
}

async function submitArticle(slug, userId, articleId) {
  const { pub } = await requirePubPermission(slug, userId, ['owner', 'editor', 'writer']);
  const article = await db.queryOne('SELECT id, author_id, title FROM articles WHERE id = ?', [articleId]);
  if (!article || Number(article.author_id) !== Number(userId)) {
    throw new AppError('You can only submit your own stories.', 403, 'FORBIDDEN');
  }

  await db.query(
    `INSERT INTO publication_submissions (publication_id, article_id, submitted_by, status)
     VALUES (?, ?, ?, 'pending')
     ON DUPLICATE KEY UPDATE status = 'pending', editor_note = NULL, reviewed_by = NULL, reviewed_at = NULL`,
    [pub.id, articleId, userId]
  );

  const submitter = await db.queryOne('SELECT full_name FROM users WHERE id = ?', [userId]);
  if (Number(pub.owner_id) !== Number(userId)) {
    await createNotification({
      userId: pub.owner_id,
      actorId: userId,
      type: 'pub_invite',
      entityType: 'publication',
      entityId: pub.id,
      message: `${submitter.full_name} submitted "${article.title}" to ${pub.name}.`,
      link: `/pub/${slug}/manage`,
    });
  }

  return { submitted: true };
}

async function getSubmissions(slug, userId) {
  const { pub } = await requirePubPermission(slug, userId, ['owner', 'editor']);
  return db.query(
    `SELECT s.*, a.title, a.subtitle, a.slug AS article_slug, a.reading_time_minutes, a.status AS article_status,
            u.username AS author_username, u.full_name AS author_name, u.avatar_url AS author_avatar
     FROM publication_submissions s
     JOIN articles a ON a.id = s.article_id
     JOIN users u ON u.id = s.submitted_by
     WHERE s.publication_id = ?
     ORDER BY FIELD(s.status, 'pending', 'approved', 'rejected'), s.created_at DESC`,
    [pub.id]
  );
}

async function reviewSubmission(slug, userId, submissionId, { decision, editor_note }) {
  const { pub } = await requirePubPermission(slug, userId, ['owner', 'editor']);
  if (!['approved', 'rejected'].includes(decision)) {
    throw new AppError('Decision must be approved or rejected.', 400, 'INVALID_DECISION');
  }

  const sub = await db.queryOne(
    `SELECT s.*, a.title, a.slug AS article_slug
     FROM publication_submissions s
     JOIN articles a ON a.id = s.article_id
     WHERE s.id = ? AND s.publication_id = ?`,
    [submissionId, pub.id]
  );
  if (!sub) throw new AppError('Submission not found.', 404, 'NOT_FOUND');

  await db.withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE publication_submissions SET status = ?, editor_note = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?`,
      [decision, editor_note || null, userId, submissionId]
    );
    if (decision === 'approved') {
      await conn.execute(
        `UPDATE articles SET publication_id = ?, status = 'published', published_at = COALESCE(published_at, NOW()) WHERE id = ?`,
        [pub.id, sub.article_id]
      );
    }
  });

  await createNotification({
    userId: sub.submitted_by,
    actorId: userId,
    type: decision === 'approved' ? 'submission_approved' : 'submission_rejected',
    entityType: 'article',
    entityId: sub.article_id,
    message:
      decision === 'approved'
        ? `Your story "${sub.title}" was accepted and published in ${pub.name}!`
        : `Your submission "${sub.title}" to ${pub.name} was not accepted.${editor_note ? ` Note: ${editor_note}` : ''}`,
    link: decision === 'approved' ? `/story/${sub.article_slug}` : `/dashboard`,
  });

  return { status: decision };
}

async function removeArticleFromPub(slug, userId, articleId) {
  const { pub } = await requirePubPermission(slug, userId, ['owner', 'editor']);
  await db.query('UPDATE articles SET publication_id = NULL WHERE id = ? AND publication_id = ?', [articleId, pub.id]);
  return { removed: true };
}

module.exports = {
  getAllPublications,
  getMyPublications,
  createPublication,
  getPublicationBySlug,
  updatePublication,
  inviteMember,
  respondToInvite,
  updateMemberRole,
  removeMember,
  getMembersList,
  submitArticle,
  getSubmissions,
  reviewSubmission,
  removeArticleFromPub,
};
