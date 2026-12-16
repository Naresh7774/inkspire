const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');
const { AppError, asyncHandler } = require('./errorHandler');

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, username: user.username },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    throw new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED');
  }

  const decoded = jwt.verify(token, env.jwt.secret);
  const user = await db.queryOne(
    `SELECT id, username, email, full_name, bio, avatar_url, cover_url, social_links,
            role, membership_tier, is_verified, is_suspended, created_at
     FROM users WHERE id = ?`,
    [decoded.id]
  );

  if (!user) {
    throw new AppError('Account no longer exists.', 401, 'UNAUTHORIZED');
  }
  if (user.is_suspended) {
    throw new AppError('Your account has been suspended. Contact support.', 403, 'ACCOUNT_SUSPENDED');
  }

  req.user = user;
  next();
});

const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    const user = await db.queryOne(
      `SELECT id, username, email, full_name, avatar_url, role, membership_tier, is_verified, is_suspended
       FROM users WHERE id = ?`,
      [decoded.id]
    );
    req.user = user && !user.is_suspended ? user : null;
  } catch {
    req.user = null;
  }
  next();
});

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
    }
    next();
  };
}

module.exports = {
  signToken,
  requireAuth,
  optionalAuth,
  requireRole,
};
