const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const ALLOWED_STORAGE_PROVIDERS = new Set(['local', 's3', 'cloudinary']);
const DEV_JWT_SECRET_FALLBACK = 'vellum_dev_secret_change_in_production_2026';
const MIN_PRODUCTION_JWT_SECRET_LENGTH = 32;
const KNOWN_PLACEHOLDER_JWT_SECRETS = new Set([
  DEV_JWT_SECRET_FALLBACK,
  'change_this_to_a_long_random_secret_string',
  'replace_with_a_64_char_random_hex_string',
  'your_jwt_secret_change_in_production',
  'your-super-secret-jwt-key-change-in-production',
  'dev_secret_change_in_production',
  'changeme',
  'secret',
  'jwt_secret',
]);

/**
 * Validate and normalize STORAGE_PROVIDER, defaulting unset/empty to 'local'.
 */
function validateStorageProvider(rawValue) {
  const normalized = (rawValue || '').trim().toLowerCase() || 'local';
  if (!ALLOWED_STORAGE_PROVIDERS.has(normalized)) {
    throw new Error(
      `Unsupported STORAGE_PROVIDER "${normalized}". Allowed values: local, s3, cloudinary.`
    );
  }
  return normalized;
}

/**
 * Validate JWT_SECRET strictly in production while preserving the dev fallback locally.
 */
function validateJwtSecret(rawSecret, nodeEnv) {
  const secret = rawSecret ? rawSecret.trim() : '';

  if (nodeEnv === 'production') {
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required when NODE_ENV=production.');
    }
    if (KNOWN_PLACEHOLDER_JWT_SECRETS.has(secret.toLowerCase())) {
      throw new Error(
        'JWT_SECRET must not use a known development placeholder when NODE_ENV=production.'
      );
    }
    if (secret.length < MIN_PRODUCTION_JWT_SECRET_LENGTH) {
      throw new Error(
        `JWT_SECRET must be at least ${MIN_PRODUCTION_JWT_SECRET_LENGTH} characters long when NODE_ENV=production.`
      );
    }
    return secret;
  }

  return secret || DEV_JWT_SECRET_FALLBACK;
}

/**
 * Build and validate the runtime environment configuration from raw env values.
 */
function buildEnvConfig(rawEnv = process.env) {
  const nodeEnv = (rawEnv.NODE_ENV || 'development').trim() || 'development';
  const storageProvider = validateStorageProvider(rawEnv.STORAGE_PROVIDER);
  const jwtSecret = validateJwtSecret(rawEnv.JWT_SECRET, nodeEnv);

  return {
    port: parseInt(rawEnv.PORT || '5000', 10),
    nodeEnv,
    storageProvider,
    clientUrl: rawEnv.CLIENT_URL || 'http://localhost:5173',
    db: {
      host: rawEnv.DB_HOST || '127.0.0.1',
      port: parseInt(rawEnv.DB_PORT || '3306', 10),
      user: rawEnv.DB_USER || 'root',
      password: rawEnv.DB_PASSWORD || '',
      database: rawEnv.DB_NAME || 'vellum_db',
    },
    jwt: {
      secret: jwtSecret,
      expiresIn: rawEnv.JWT_EXPIRES_IN || '7d',
    },
    aws: {
      region: (rawEnv.AWS_REGION || '').trim(),
      s3Bucket: (rawEnv.S3_BUCKET || '').trim(),
      cloudfrontUrl: (rawEnv.CLOUDFRONT_URL || '').trim().replace(/\/+$/, ''),
    },
    cloudinary: {
      cloudName: rawEnv.CLOUDINARY_CLOUD_NAME || '',
      apiKey: rawEnv.CLOUDINARY_API_KEY || '',
      apiSecret: rawEnv.CLOUDINARY_API_SECRET || '',
    },
    smtp: {
      host: rawEnv.SMTP_HOST || '',
      port: parseInt(rawEnv.SMTP_PORT || '587', 10),
      user: rawEnv.SMTP_USER || '',
      pass: rawEnv.SMTP_PASS || '',
      from: rawEnv.SMTP_FROM || 'Inkspire <no-reply@inkspire.press>',
    },
  };
}

const config = buildEnvConfig(process.env);

Object.defineProperties(config, {
  buildEnvConfig: { value: buildEnvConfig, enumerable: false },
  validateStorageProvider: { value: validateStorageProvider, enumerable: false },
  validateJwtSecret: { value: validateJwtSecret, enumerable: false },
  ALLOWED_STORAGE_PROVIDERS: { value: ALLOWED_STORAGE_PROVIDERS, enumerable: false },
  DEV_JWT_SECRET_FALLBACK: { value: DEV_JWT_SECRET_FALLBACK, enumerable: false },
  KNOWN_PLACEHOLDER_JWT_SECRETS: { value: KNOWN_PLACEHOLDER_JWT_SECRETS, enumerable: false },
});

module.exports = config;
