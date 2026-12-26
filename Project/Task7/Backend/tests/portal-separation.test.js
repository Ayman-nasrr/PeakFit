const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const backendRoot = path.resolve(__dirname, '..');
const projectRoot = path.resolve(backendRoot, '../..');
const siteHeader = fs.readFileSync(path.join(projectRoot, 'Task5/PeakFit_Frontend/js/components/site-header.js'), 'utf8');
const customerLogin = fs.readFileSync(path.join(projectRoot, 'Task5/PeakFit_Frontend/login.html'), 'utf8');
const adminLogin = fs.readFileSync(path.join(backendRoot, 'admin-ui/login.html'), 'utf8');
const authSource = fs.readFileSync(path.join(backendRoot, 'src/auth.js'), 'utf8');
const serverSource = fs.readFileSync(path.join(backendRoot, 'server.js'), 'utf8');

test('customer and administrator have visibly separate login portals', () => {
  assert.match(siteHeader, /Customer sign in/);
  assert.match(customerLogin, /Customer sign in/);
  assert.match(customerLogin, /href="\/admin\/login"/);
  assert.match(adminLogin, /Administrator sign in/);
  assert.match(adminLogin, /href="\/login\.html"/);
  assert.match(authSource, /router\.post\('\/login'/);
  assert.match(authSource, /router\.post\('\/admin\/login'/);
});

test('server protects customer and admin pages by the authenticated role', () => {
  assert.match(serverSource, /if \(role !== 'Customer'\)/);
  assert.match(serverSource, /if \(role !== 'Admin'\)/);
  assert.match(serverSource, /role === 'Admin' \? '\/admin'/);
});

test('admin image fallbacks do not use CSP-blocked inline event handlers', () => {
  const adminJs = fs.readFileSync(path.join(backendRoot, 'admin-ui/admin.js'), 'utf8');
  assert.doesNotMatch(adminJs, /\sonerror\s*=/i);
  assert.doesNotMatch(adminJs, /\sonclick\s*=/i);
});


test('customer order history APIs require the customer role and scope by that customer id', () => {
  const customerSource = fs.readFileSync(path.join(backendRoot, 'src/customer.js'), 'utf8');
  assert.match(customerSource, /router\.use\(\.\.\.requireCustomer\)/);
  assert.match(customerSource, /WHERE o\.order_id = \? AND o\.customer_id = \?/);
  assert.match(customerSource, /WHERE customer_id = \?/);
});

test('password reset tokens are delivered in URL fragments and removed from browser history', () => {
  const authSource = fs.readFileSync(path.join(backendRoot, 'src/auth.js'), 'utf8');
  const resetUi = fs.readFileSync(path.join(projectRoot, 'Task5/PeakFit_Frontend/js/pages/password-reset.js'), 'utf8');
  assert.match(authSource, /resetMode === 'console' && process\.env\.NODE_ENV !== 'production'/);
  assert.match(authSource, /reset-password\.html#token=/);
  assert.match(resetUi, /location\.hash/);
  assert.match(resetUi, /history\.replaceState/);
  assert.match(serverSource, /referrerPolicy: \{ policy: 'no-referrer' \}/);
});


test('password reset removes legacy query tokens as well as fragment tokens from the address bar', () => {
  const resetUi = fs.readFileSync(path.join(projectRoot, 'Task5/PeakFit_Frontend/js/pages/password-reset.js'), 'utf8');
  assert.match(resetUi, /queryResetParams\.get\('token'\)/);
  assert.match(resetUi, /if \(resetToken\) history\.replaceState\(null, '', location\.pathname\)/);
});

test('addresses already used by an order cannot be edited or deleted', () => {
  const customerSource = fs.readFileSync(path.join(backendRoot, 'src/customer.js'), 'utf8');
  assert.equal((customerSource.match(/This address is linked to an existing order/g) || []).length, 2);
  assert.equal((customerSource.match(/shipping_address_id = \? AND customer_id = \?/g) || []).length >= 2, true);
});
