const crypto = require('node:crypto');

function isAllowedMutationOrigin(origin, expectedOrigin) {
  if (typeof origin !== 'string' || typeof expectedOrigin !== 'string') return false;
  try {
    const actual = new URL(origin);
    const expected = new URL(expectedOrigin);
    if (!['https:', 'http:'].includes(actual.protocol) || !['https:', 'http:'].includes(expected.protocol)) return false;
    return actual.origin === expected.origin;
  } catch { return false; }
}

function isValidCsrfToken(cookieToken, headerToken) {
  if (typeof cookieToken !== 'string' || typeof headerToken !== 'string') return false;
  if (!/^[a-f0-9]{64}$/i.test(cookieToken) || !/^[a-f0-9]{64}$/i.test(headerToken)) return false;
  const cookie = Buffer.from(cookieToken, 'hex');
  const header = Buffer.from(headerToken, 'hex');
  return cookie.length === header.length && crypto.timingSafeEqual(cookie, header);
}

module.exports = { isAllowedMutationOrigin, isValidCsrfToken };
