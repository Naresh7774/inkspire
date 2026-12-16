const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const db = require('../config/db');
const env = require('../config/env');
const { AppError } = require('../middleware/errorHandler');
const { signToken } = require('../middleware/auth');
const { safeJsonParse } = require('../utils/helpers');

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    full_name: user.full_name,
    bio: user.bio,
    avatar_url: user.avatar_url,
    cover_url: user.cover_url,
    social_links: safeJsonParse(user.social_links, {}),
    role: user.role,
    membership_tier: user.membership_tier,
    is_verified: Boolean(user.is_verified),
    created_at: user.created_at,
  };
}

async function register({ fullName, username, email, password }) {
  const existing = await db.queryOne(
    'SELECT id, email, username FROM users WHERE email = ? OR username = ?',
    [email, username]
  );

  if (existing) {
    if (existing.email === email) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_IN_USE');
    }
    throw new AppError('That username is already taken.', 409, 'USERNAME_IN_USE');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await db.withTransaction(async (conn) => {
    const [result] = await conn.execute(
      `INSERT INTO users (username, email, password_hash, full_name, social_links)
       VALUES (?, ?, ?, ?, ?)`,
      [username, email, passwordHash, fullName, JSON.stringify({})]
    );
    const userId = result.insertId;

    await conn.execute(
      `INSERT INTO user_settings (user_id, preferred_topics) VALUES (?, ?)`,
      [userId, JSON.stringify([])]
    );

    await conn.execute(
      `INSERT INTO subscriptions (user_id, plan_code, status, provider, amount_cents, current_period_start, current_period_end)
       VALUES (?, 'free', 'active', 'mock_stripe', 0, NOW(), DATE_ADD(NOW(), INTERVAL 100 YEAR))`,
      [userId]
    );

    const [rows] = await conn.execute('SELECT * FROM users WHERE id = ?', [userId]);
    return rows[0];
  });

  const token = signToken(user);
  return { token, user: sanitizeUser(user) };
}

async function login({ identifier, password }) {
  const user = await db.queryOne(
    'SELECT * FROM users WHERE email = ? OR username = ?',
    [identifier.toLowerCase(), identifier.toLowerCase()]
  );

  if (!user) {
    throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
  }
  if (user.is_suspended) {
    throw new AppError('This account has been suspended.', 403, 'ACCOUNT_SUSPENDED');
  }

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) {
    throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
  }

  const token = signToken(user);
  return { token, user: sanitizeUser(user) };
}

async function getMe(userId) {
  const user = await db.queryOne('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) {
    throw new AppError('User not found.', 404, 'NOT_FOUND');
  }
  const settings = await db.queryOne('SELECT * FROM user_settings WHERE user_id = ?', [userId]);
  const unreadRow = await db.queryOne(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
    [userId]
  );

  return {
    user: sanitizeUser(user),
    settings: settings
      ? {
          ...settings,
          preferred_topics: safeJsonParse(settings.preferred_topics, []),
        }
      : null,
    unreadNotifications: unreadRow?.count || 0,
  };
}

async function forgotPassword(email) {
  const user = await db.queryOne('SELECT id, email, full_name FROM users WHERE email = ?', [email]);
  if (!user) {
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  await db.query(
    'UPDATE users SET reset_token = ?, reset_token_expires = DATE_ADD(NOW(), INTERVAL 30 MINUTE) WHERE id = ?',
    [tokenHash, user.id]
  );

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;

  if (env.smtp.host && env.smtp.user && env.smtp.pass) {
    const transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    });
    await transporter.sendMail({
      from: env.smtp.from,
      to: user.email,
      subject: 'Reset your Inkspire password',
      html: `<p>Hi ${user.full_name},</p><p>Click below to reset your Inkspire password (valid for 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
    });
  } else {
    console.log(`[Inkspire Dev Password Reset] ${user.email}: ${resetUrl}`);
  }

  return {
    sent: true,
    ...(env.nodeEnv !== 'production' ? { devResetToken: rawToken, devResetUrl: resetUrl } : {}),
  };
}

async function resetPassword(rawToken, newPassword) {
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const user = await db.queryOne(
    'SELECT id FROM users WHERE reset_token = ? AND reset_token_expires > NOW()',
    [tokenHash]
  );

  if (!user) {
    throw new AppError('Reset token is invalid or has expired.', 400, 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.query(
    'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
    [passwordHash, user.id]
  );

  return { reset: true };
}

async function changePassword(userId, currentPassword, newPassword) {
  const user = await db.queryOne('SELECT id, password_hash FROM users WHERE id = ?', [userId]);
  if (!user) {
    throw new AppError('User not found.', 404, 'NOT_FOUND');
  }

  const match = await bcrypt.compare(currentPassword, user.password_hash);
  if (!match) {
    throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
  return { updated: true };
}

module.exports = {
  sanitizeUser,
  register,
  login,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword,
};
