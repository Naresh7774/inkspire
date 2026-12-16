const sanitizeHtml = require('sanitize-html');
const slugifyLib = require('slugify');
const crypto = require('crypto');

const SANITIZE_OPTIONS = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
    'strong', 'em', 'u', 's', 'del', 'mark',
    'blockquote', 'pre', 'code',
    'ul', 'ol', 'li',
    'a', 'img', 'figure', 'figcaption',
  ],
  allowedAttributes: {
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    code: ['class'],
    pre: ['class'],
    '*': ['data-highlight-id'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer nofollow' }, true),
  },
};

function sanitizeArticleHtml(html = '') {
  return sanitizeHtml(html, SANITIZE_OPTIONS);
}

function stripHtml(html = '') {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, ' ')
    .trim();
}

function calculateReadingTime(html = '') {
  const text = stripHtml(html);
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  return Math.max(1, Math.ceil(words / 225));
}

function buildExcerpt(html = '', subtitle = '', maxLength = 220) {
  const plain = stripHtml(html);
  const source = plain || subtitle || '';
  if (source.length <= maxLength) return source;
  return `${source.slice(0, maxLength).trimEnd()}…`;
}

function makeSlug(text = '', addSuffix = false) {
  const base = slugifyLib(text || 'story', { lower: true, strict: true, trim: true }) || 'story';
  if (!addSuffix) return base;
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base.slice(0, 220)}-${suffix}`;
}

function parsePagination(query = {}, defaultLimit = 12, maxLimit = 50) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function safeJsonParse(val, fallback = null) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

module.exports = {
  sanitizeArticleHtml,
  stripHtml,
  calculateReadingTime,
  buildExcerpt,
  makeSlug,
  parsePagination,
  safeJsonParse,
};
