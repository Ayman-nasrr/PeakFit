const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidCsrfToken } = require('../src/security');

test('double-submit CSRF token accepts only matching 32-byte hex tokens', () => {
  const token = 'a'.repeat(64);
  assert.equal(isValidCsrfToken(token, token), true);
  assert.equal(isValidCsrfToken(token, 'b'.repeat(64)), false);
  assert.equal(isValidCsrfToken(token, ''), false);
  assert.equal(isValidCsrfToken('short', 'short'), false);
  assert.equal(isValidCsrfToken(null, token), false);
});
