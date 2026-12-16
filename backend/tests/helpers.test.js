const test = require('node:test');
const assert = require('node:assert/strict');
const {
  sanitizeArticleHtml,
  stripHtml,
  calculateReadingTime,
  buildExcerpt,
  makeSlug,
  parsePagination,
} = require('../src/utils/helpers');
const { signToken } = require('../src/middleware/auth');
const jwt = require('jsonwebtoken');
const env = require('../src/config/env');

test('sanitizeArticleHtml strips script tags and unsafe event handlers', () => {
  const dirty = '<p>Hello <script>alert(1)</script><img src="https://x.com/a.png" onerror="evil()"></p>';
  const clean = sanitizeArticleHtml(dirty);
  assert.equal(clean.includes('<script>'), false);
  assert.equal(clean.includes('onerror'), false);
  assert.equal(clean.includes('Hello'), true);
});

test('calculateReadingTime returns at least 1 minute and scales with word count', () => {
  assert.equal(calculateReadingTime('<p>Short note</p>'), 1);
  const words450 = `<p>${Array(450).fill('word').join(' ')}</p>`;
  assert.equal(calculateReadingTime(words450), 2);
});

test('buildExcerpt trims long prose cleanly', () => {
  const longHtml = `<p>${'a'.repeat(300)}</p>`;
  const excerpt = buildExcerpt(longHtml, '', 100);
  assert.equal(excerpt.length <= 101, true);
  assert.equal(excerpt.endsWith('…'), true);
});

test('makeSlug normalizes titles and supports uniqueness suffix', () => {
  assert.equal(makeSlug('Why Paper Interfaces Work!'), 'why-paper-interfaces-work');
  const suffixed = makeSlug('Why Paper Interfaces Work!', true);
  assert.match(suffixed, /^why-paper-interfaces-work-[a-f0-9]{6}$/);
});

test('parsePagination bounds page and limit safely', () => {
  const res = parsePagination({ page: '-2', limit: '999' }, 12, 50);
  assert.deepEqual(res, { page: 1, limit: 50, offset: 0 });
});

test('signToken encodes id, role, and username cleanly', () => {
  const token = signToken({ id: 42, role: 'user', username: 'elena' });
  const decoded = jwt.verify(token, env.jwt.secret);
  assert.equal(decoded.id, 42);
  assert.equal(decoded.role, 'user');
  assert.equal(decoded.username, 'elena');
});

test('Express app mounts without missing modules', () => {
  const app = require('../src/app');
  assert.equal(typeof app, 'function');
  assert.equal(stripHtml('<p><strong>Clean</strong></p>'), 'Clean');
});
