const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const env = require('../src/config/env');
const { buildEnvConfig, DEV_JWT_SECRET_FALLBACK } = env;

const BACKEND_ROOT = path.resolve(__dirname, '..');

function loadEnvInSubprocess(envOverrides) {
  return spawnSync(process.execPath, ['-e', "require('./src/config/env')"], {
    cwd: BACKEND_ROOT,
    env: {
      ...process.env,
      ...envOverrides,
    },
    encoding: 'utf8',
  });
}

test('STORAGE_PROVIDER defaults to local and allows local, s3, and cloudinary', () => {
  assert.equal(buildEnvConfig({ NODE_ENV: 'development' }).storageProvider, 'local');
  assert.equal(buildEnvConfig({ NODE_ENV: 'development', STORAGE_PROVIDER: '' }).storageProvider, 'local');
  assert.equal(buildEnvConfig({ NODE_ENV: 'development', STORAGE_PROVIDER: 'local' }).storageProvider, 'local');
  assert.equal(buildEnvConfig({ NODE_ENV: 'development', STORAGE_PROVIDER: ' S3 ' }).storageProvider, 's3');
  assert.equal(buildEnvConfig({ NODE_ENV: 'development', STORAGE_PROVIDER: 'Cloudinary' }).storageProvider, 'cloudinary');
});

test('STORAGE_PROVIDER rejects unsupported values immediately at startup', () => {
  assert.throws(
    () => buildEnvConfig({ NODE_ENV: 'development', STORAGE_PROVIDER: 'azure' }),
    /Unsupported STORAGE_PROVIDER "azure"\. Allowed values: local, s3, cloudinary\./
  );

  const run = loadEnvInSubprocess({
    NODE_ENV: 'development',
    STORAGE_PROVIDER: 'gcs',
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /Unsupported STORAGE_PROVIDER "gcs"\. Allowed values: local, s3, cloudinary\./);
});

test('development mode preserves existing JWT fallback secret when JWT_SECRET is unset', () => {
  const devDefault = buildEnvConfig({ NODE_ENV: 'development' });
  assert.equal(devDefault.jwt.secret, DEV_JWT_SECRET_FALLBACK);
  assert.equal(devDefault.jwt.secret, 'vellum_dev_secret_change_in_production_2026');

  const unsetEnv = buildEnvConfig({});
  assert.equal(unsetEnv.nodeEnv, 'development');
  assert.equal(unsetEnv.jwt.secret, 'vellum_dev_secret_change_in_production_2026');
});

test('production mode requires a non-empty JWT_SECRET', () => {
  for (const candidate of [undefined, '', '   ']) {
    assert.throws(
      () => buildEnvConfig({ NODE_ENV: 'production', JWT_SECRET: candidate }),
      /JWT_SECRET environment variable is required when NODE_ENV=production\./
    );
  }

  const run = loadEnvInSubprocess({
    NODE_ENV: 'production',
    JWT_SECRET: '',
    STORAGE_PROVIDER: 's3',
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /JWT_SECRET environment variable is required when NODE_ENV=production\./);
});

test('production mode rejects known development placeholder JWT secrets', () => {
  const placeholders = [
    'vellum_dev_secret_change_in_production_2026',
    'change_this_to_a_long_random_secret_string',
    'CHANGE_THIS_TO_A_LONG_RANDOM_SECRET_STRING',
    'replace_with_a_64_char_random_hex_string',
  ];

  for (const placeholder of placeholders) {
    assert.throws(
      () => buildEnvConfig({ NODE_ENV: 'production', JWT_SECRET: placeholder }),
      /known development placeholder/
    );
  }

  const run = loadEnvInSubprocess({
    NODE_ENV: 'production',
    JWT_SECRET: 'change_this_to_a_long_random_secret_string',
    STORAGE_PROVIDER: 'local',
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /known development placeholder/);
});

test('production mode requires JWT_SECRET of at least 32 characters and accepts strong secrets', () => {
  assert.throws(
    () => buildEnvConfig({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(31) }),
    /at least 32 characters/
  );

  const runShort = loadEnvInSubprocess({
    NODE_ENV: 'production',
    JWT_SECRET: 'short-prod-secret-under-32-char',
    STORAGE_PROVIDER: 's3',
  });
  assert.notEqual(runShort.status, 0);
  assert.match(runShort.stderr, /at least 32 characters/);

  const strongSecret = '9f8e7d6c5b4a39281726354455667788';
  assert.equal(strongSecret.length, 32);

  const prodConfig = buildEnvConfig({
    NODE_ENV: 'production',
    JWT_SECRET: ` ${strongSecret} `,
    STORAGE_PROVIDER: 's3',
  });
  assert.equal(prodConfig.jwt.secret, strongSecret);
  assert.equal(prodConfig.storageProvider, 's3');

  const runValid = loadEnvInSubprocess({
    NODE_ENV: 'production',
    JWT_SECRET: strongSecret,
    STORAGE_PROVIDER: 's3',
  });
  assert.equal(runValid.status, 0);
});

test('env export keeps expected config keys and preserves db and smtp defaults', () => {
  assert.deepEqual(Object.keys(env), [
    'port',
    'nodeEnv',
    'storageProvider',
    'clientUrl',
    'db',
    'jwt',
    'aws',
    'cloudinary',
    'smtp',
  ]);

  const cfg = buildEnvConfig({});
  assert.deepEqual(cfg.db, {
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '',
    database: 'vellum_db',
  });
  assert.deepEqual(cfg.smtp, {
    host: '',
    port: 587,
    user: '',
    pass: '',
    from: 'Inkspire <no-reply@inkspire.press>',
  });
});
