const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowedMutationOrigin } = require('../src/security');
const { validateRuntimeConfig } = require('../src/config-validation');

test('same-origin mutation guard accepts matching HTTP or HTTPS origins only', () => {
  assert.equal(isAllowedMutationOrigin('https://shop.example.com', 'https://shop.example.com'), true);
  assert.equal(isAllowedMutationOrigin('http://localhost:3000', 'http://localhost:3000'), true);
  assert.equal(isAllowedMutationOrigin('https://evil.example.com', 'https://shop.example.com'), false);
  assert.equal(isAllowedMutationOrigin('https://shop.example.com:444', 'https://shop.example.com'), false);
  assert.equal(isAllowedMutationOrigin('null', 'https://shop.example.com'), false);
  assert.equal(isAllowedMutationOrigin(undefined, 'https://shop.example.com'), false);
});

test('production config rejects weak or insecure settings', () => {
  const errors = validateRuntimeConfig({ NODE_ENV: 'production', JWT_SECRET: 'short', APP_BASE_URL: 'http://localhost:3000', COOKIE_SECURE: 'false', DB_ENCRYPT: 'false', DB_TRUST_SERVER_CERTIFICATE: 'true', DB_PASSWORD: 'change-me', RESET_EMAIL_MODE: 'console' });
  assert.ok(errors.length >= 6);
});

test('production config accepts HTTPS, strong secrets and verified SQL TLS', () => {
  const errors = validateRuntimeConfig({
    NODE_ENV: 'production',
    JWT_SECRET: 'a'.repeat(64) + '9f2be28c1d',
    APP_BASE_URL: 'https://shop.example.com',
    COOKIE_SECURE: 'true',
    DB_ENCRYPT: 'true',
    DB_TRUST_SERVER_CERTIFICATE: 'false',
    DB_HOST: 'sql.example.internal', DB_NAME: 'PeakFit_Sports', DB_USER: 'peakfit_app', DB_PORT: '1433',
    DB_PASSWORD: 'production-only-secret-value', TRUST_PROXY: '1',
    RESET_EMAIL_MODE: 'disabled'
  });
  assert.deepEqual(errors, []);
});


test('API rate limiting and origin checks run before body parsing', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const server = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
  const limiter = server.indexOf("app.use('/api', apiLimiter)");
  const originGuard = server.indexOf("app.use('/api', sameOriginMutationGuard)");
  const jsonParser = server.indexOf("app.use(express.json");
  assert.ok(limiter >= 0 && originGuard >= 0 && jsonParser >= 0);
  assert.ok(limiter < jsonParser);
  assert.ok(originGuard < jsonParser);
});
