const test = require('node:test');
const assert = require('node:assert/strict');
const { SESSION_COOKIE_NAMES, LEGACY_SESSION_COOKIE, cookieNameForRole, sessionCandidates, selectedSession } = require('../src/session-cookies');

test('customer and admin sessions use different cookie names', () => {
  assert.notEqual(SESSION_COOKIE_NAMES.Customer, SESSION_COOKIE_NAMES.Admin);
  assert.equal(cookieNameForRole('Customer'), 'peakfit_customer_access');
  assert.equal(cookieNameForRole('Admin'), 'peakfit_admin_access');
  assert.equal(LEGACY_SESSION_COOKIE, 'peakfit_access');
  assert.throws(() => cookieNameForRole('Guest'));
});

test('session resolution identifies the portal-specific cookie', () => {
  assert.deepEqual(selectedSession({ peakfit_customer_access: 'customer-token' }), {
    role: 'Customer', name: 'peakfit_customer_access', token: 'customer-token'
  });
  assert.deepEqual(selectedSession({ peakfit_admin_access: 'admin-token' }), {
    role: 'Admin', name: 'peakfit_admin_access', token: 'admin-token'
  });
  assert.equal(selectedSession({ peakfit_access: 'legacy-token' }), null);
});

test('admin cookie takes precedence if both role cookies are present', () => {
  assert.equal(selectedSession({
    peakfit_customer_access: 'customer-token',
    peakfit_admin_access: 'admin-token'
  }).role, 'Admin');
});
