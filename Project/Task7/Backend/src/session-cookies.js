const SESSION_COOKIE_NAMES = Object.freeze({
  Customer: 'peakfit_customer_access',
  Admin: 'peakfit_admin_access'
});
const LEGACY_SESSION_COOKIE = 'peakfit_access';

function cookieNameForRole(role) {
  const name = SESSION_COOKIE_NAMES[role];
  if (!name) throw new Error('Unsupported session role.');
  return name;
}

function sessionCandidates(cookies = {}) {
  return [
    { role: 'Admin', name: SESSION_COOKIE_NAMES.Admin, token: cookies[SESSION_COOKIE_NAMES.Admin] || null },
    { role: 'Customer', name: SESSION_COOKIE_NAMES.Customer, token: cookies[SESSION_COOKIE_NAMES.Customer] || null }
  ].filter((candidate) => Boolean(candidate.token));
}

function selectedSession(cookies = {}) {
  return sessionCandidates(cookies)[0] || null;
}

module.exports = { SESSION_COOKIE_NAMES, LEGACY_SESSION_COOKIE, cookieNameForRole, sessionCandidates, selectedSession };
