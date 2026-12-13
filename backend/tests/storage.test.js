const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { detectImageType, validateImageBuffer } = require('../src/middleware/upload');
const { sanitizeFolder, resolveStorageConfig, uploadImage } = require('../src/config/cloudinary');

const VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);
const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_GIF = Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00;', 'ascii');
const VALID_WEBP = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x12, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
]);

test('detectImageType accepts JPEG, PNG, GIF, WebP and rejects spoofed payload', () => {
  assert.deepEqual(detectImageType(VALID_PNG), { mime: 'image/png', ext: '.png' });
  assert.deepEqual(detectImageType(VALID_JPEG), { mime: 'image/jpeg', ext: '.jpg' });
  assert.deepEqual(detectImageType(VALID_GIF), { mime: 'image/gif', ext: '.gif' });
  assert.deepEqual(detectImageType(VALID_WEBP), { mime: 'image/webp', ext: '.webp' });
  assert.equal(detectImageType(Buffer.from('<svg onload=alert(1)></svg>')), null);
});

test('validateImageBuffer rejects disguised HTML/text and oversized payloads', () => {
  assert.throws(
    () =>
      validateImageBuffer({
        mimetype: 'image/png',
        originalname: 'evil.png',
        buffer: Buffer.from('<script>alert(1)</script>'),
      }),
    (err) => err.code === 'INVALID_FILE_SIGNATURE'
  );

  assert.throws(
    () =>
      validateImageBuffer({
        mimetype: 'image/jpeg',
        originalname: 'mismatch.jpg',
        buffer: VALID_PNG,
      }),
    (err) => err.code === 'INVALID_FILE_SIGNATURE'
  );

  assert.throws(
    () =>
      validateImageBuffer({
        mimetype: 'image/png',
        originalname: 'huge.png',
        buffer: Buffer.concat([VALID_PNG, Buffer.alloc(5 * 1024 * 1024 + 1)]),
      }),
    (err) => err.code === 'FILE_TOO_LARGE'
  );
});

test('sanitizeFolder strips traversal and enforces safe path segments', () => {
  assert.equal(sanitizeFolder('vellum/avatars'), 'vellum/avatars');
  assert.equal(sanitizeFolder('../../etc/passwd'), 'etc/passwd');
  assert.equal(sanitizeFolder('///'), 'vellum');
});

test('resolveStorageConfig rejects unsupported STORAGE_PROVIDER values', () => {
  assert.equal(resolveStorageConfig({ storageProvider: 'local' }).provider, 'local');
  assert.equal(resolveStorageConfig({ storageProvider: 'S3' }).provider, 's3');
  assert.equal(resolveStorageConfig({ storageProvider: 'cloudinary' }).provider, 'cloudinary');

  assert.throws(
    () => resolveStorageConfig({ storageProvider: 'azure' }),
    (err) => err.code === 'STORAGE_CONFIG_ERROR'
  );
});

test('local upload writes verified image and preserves /uploads response shape', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inkspire-local-up-'));
  try {
    const res = await uploadImage(
      { mimetype: 'image/png', originalname: '../../evil.png', buffer: VALID_PNG },
      'vellum/articles',
      { storageProvider: 'local', uploadsDir: tmpDir }
    );
    assert.equal(res.provider, 'local');
    assert.match(res.url, /^\/uploads\/[0-9]+-[a-f0-9]+\.png$/);
    assert.equal(res.publicId.endsWith('.png'), true);
    assert.equal(res.publicId.includes('evil'), false);
    assert.equal(fs.existsSync(path.join(tmpDir, res.publicId)), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('s3 upload uses PutObjectCommand with safe folder key and returns CloudFront URL', async () => {
  const sentCommands = [];
  const fakeS3Client = {
    async send(cmd) {
      sentCommands.push(cmd.input);
      return { ETag: '"mock-etag"' };
    },
  };

  for (const folder of ['vellum/avatars', 'vellum/covers', 'vellum/publications', 'vellum/articles']) {
    const res = await uploadImage(
      { mimetype: 'image/png', originalname: 'photo.png', buffer: VALID_PNG },
      folder,
      {
        storageProvider: 's3',
        aws: {
          region: 'us-east-1',
          s3Bucket: 'inkspire-dev-uploads-123456789012',
          cloudfrontUrl: 'https://d111111abcdef8.cloudfront.net/',
        },
        s3Client: fakeS3Client,
      }
    );

    assert.equal(res.provider, 's3');
    assert.ok(res.publicId.startsWith(`${folder}/`));
    assert.equal(res.url, `https://d111111abcdef8.cloudfront.net/${res.publicId}`);
  }

  assert.equal(sentCommands.length, 4);
  assert.equal(sentCommands[0].Bucket, 'inkspire-dev-uploads-123456789012');
  assert.equal(sentCommands[0].ContentType, 'image/png');
  assert.equal(sentCommands[0].ACL, undefined);
});

test('s3 provider fails loudly without falling back even when Cloudinary credentials exist', async () => {
  await assert.rejects(
    () =>
      uploadImage(
        { mimetype: 'image/png', originalname: 'test.png', buffer: VALID_PNG },
        'vellum/articles',
        {
          storageProvider: 's3',
          aws: { region: 'us-east-1', s3Bucket: '', cloudfrontUrl: '' },
          cloudinary: { cloudName: 'demo', apiKey: 'key', apiSecret: 'sec' },
        }
      ),
    (err) => err.code === 'STORAGE_CONFIG_ERROR'
  );
});

test('cloudinary provider fails clearly when credentials are missing', async () => {
  await assert.rejects(
    () =>
      uploadImage(
        { mimetype: 'image/png', originalname: 'test.png', buffer: VALID_PNG },
        'vellum/articles',
        {
          storageProvider: 'cloudinary',
          cloudinary: { cloudName: '', apiKey: '', apiSecret: '' },
        }
      ),
    (err) => err.code === 'STORAGE_CONFIG_ERROR'
  );
});
