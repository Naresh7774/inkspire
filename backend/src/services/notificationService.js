const db = require('../config/db');

let ioInstance = null;

function setSocketIO(io) {
  ioInstance = io;
}

function getSocketIO() {
  return ioInstance;
}

const SETTING_MAP = {
  follow: 'notify_follows',
  clap: 'notify_claps',
  comment: 'notify_comments',
  reply: 'notify_comments',
  pub_invite: 'notify_publications',
  submission_approved: 'notify_publications',
  submission_rejected: 'notify_publications',
};

async function createNotification({ userId, actorId = null, type, entityType = null, entityId = null, message, link = null }) {
  if (!userId || (actorId && Number(userId) === Number(actorId))) {
    return null;
  }

  const settingCol = SETTING_MAP[type];
  if (settingCol) {
    const settings = await db.queryOne(`SELECT ${settingCol} AS enabled FROM user_settings WHERE user_id = ?`, [userId]);
    if (settings && !settings.enabled) {
      return null;
    }
  }

  const result = await db.query(
    `INSERT INTO notifications (user_id, actor_id, type, entity_type, entity_id, message, link)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, actorId, type, entityType, entityId, message, link]
  );

  const created = await db.queryOne(
    `SELECT n.*, u.username AS actor_username, u.full_name AS actor_name, u.avatar_url AS actor_avatar
     FROM notifications n
     LEFT JOIN users u ON u.id = n.actor_id
     WHERE n.id = ?`,
    [result.insertId]
  );

  if (ioInstance && created) {
    ioInstance.to(`user:${userId}`).emit('notification:new', created);
  }

  return created;
}

module.exports = {
  setSocketIO,
  getSocketIO,
  createNotification,
};
