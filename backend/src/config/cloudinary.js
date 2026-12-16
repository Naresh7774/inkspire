const cloudinary = require('cloudinary').v2;
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const env = require('./env');
const { AppError } = require('../middleware/errorHandler');
const { validateImageBuffer } = require('../middleware/upload');

const VALID_PROVIDERS = new Set(['local', 's3', 'cloudinary']);

const isCloudinaryConfigured = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
  });
}

const uploadsDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function sanitizeFolder(folder = 'vellum') {
  const raw = String(folder || 'vellum').trim();
  const segments = raw
    .split('/')
    .map((s) => s.trim().toLowerCase().replace(/[^a-z0-9_-]/g, ''))
    .filter((s) => s && s !== '.' && s !== '..');
  return segments.length ? segments.join('/') : 'vellum';
}

function resolveStorageConfig(overrides = {}) {
  const provider = (overrides.storageProvider || env.storageProvider || 'local').trim().toLowerCase();
  if (!VALID_PROVIDERS.has(provider)) {
    throw new AppError(
      `Unsupported STORAGE_PROVIDER "${provider}". Allowed values: local, s3, cloudinary.`,
      500,
      'STORAGE_CONFIG_ERROR'
    );
  }

  return {
    provider,
    aws: {
      region: (overrides.aws?.region ?? env.aws.region ?? '').trim(),
      s3Bucket: (overrides.aws?.s3Bucket ?? env.aws.s3Bucket ?? '').trim(),
      cloudfrontUrl: (overrides.aws?.cloudfrontUrl ?? env.aws.cloudfrontUrl ?? '').trim().replace(/\/+$/, ''),
    },
    cloudinary: {
      cloudName: overrides.cloudinary?.cloudName ?? env.cloudinary.cloudName ?? '',
      apiKey: overrides.cloudinary?.apiKey ?? env.cloudinary.apiKey ?? '',
      apiSecret: overrides.cloudinary?.apiSecret ?? env.cloudinary.apiSecret ?? '',
    },
    uploadsDir: overrides.uploadsDir || uploadsDir,
  };
}

/**
 * Upload an image buffer explicitly using configured STORAGE_PROVIDER (local | s3 | cloudinary).
 * Preserves { url, publicId, provider } response shape without silent cross-provider fallbacks.
 */
async function uploadImage(file, folder = 'vellum', options = {}) {
  if (!file) return null;

  const detected = validateImageBuffer(file);
  const safeFolder = sanitizeFolder(folder);
  const cfg = resolveStorageConfig(options);
  const filename = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${detected.ext}`;

  if (cfg.provider === 'local') {
    await fs.promises.mkdir(cfg.uploadsDir, { recursive: true });
    const targetPath = path.join(cfg.uploadsDir, filename);
    await fs.promises.writeFile(targetPath, file.buffer);
    return {
      url: `/uploads/${filename}`,
      publicId: filename,
      provider: 'local',
    };
  }

  if (cfg.provider === 's3') {
    const { region, s3Bucket, cloudfrontUrl } = cfg.aws;
    if (!region || !s3Bucket || !cloudfrontUrl) {
      throw new AppError(
        'STORAGE_PROVIDER=s3 requires AWS_REGION, S3_BUCKET, and CLOUDFRONT_URL to be configured.',
        500,
        'STORAGE_CONFIG_ERROR'
      );
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(cloudfrontUrl);
    } catch {
      throw new AppError('CLOUDFRONT_URL must be a valid URL (e.g. https://d111111abcdef8.cloudfront.net).', 500, 'STORAGE_CONFIG_ERROR');
    }
    if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
      throw new AppError('CLOUDFRONT_URL must use https:// or http://.', 500, 'STORAGE_CONFIG_ERROR');
    }

    const key = `${safeFolder}/${filename}`;
    const s3 = options.s3Client || new S3Client({ region });
    await s3.send(
      new PutObjectCommand({
        Bucket: s3Bucket,
        Key: key,
        Body: file.buffer,
        ContentType: detected.mime,
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    return {
      url: `${cloudfrontUrl}/${key}`,
      publicId: key,
      provider: 's3',
    };
  }

  // cfg.provider === 'cloudinary'
  const cldCfg = cfg.cloudinary;
  if (!cldCfg.cloudName || !cldCfg.apiKey || !cldCfg.apiSecret) {
    throw new AppError(
      'STORAGE_PROVIDER=cloudinary requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
      500,
      'STORAGE_CONFIG_ERROR'
    );
  }

  const cldClient = options.cloudinaryClient || cloudinary;
  return new Promise((resolve, reject) => {
    const stream = cldClient.uploader.upload_stream(
      {
        folder: safeFolder,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          provider: 'cloudinary',
        });
      }
    );
    stream.end(file.buffer);
  });
}

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  sanitizeFolder,
  resolveStorageConfig,
  uploadImage,
};
