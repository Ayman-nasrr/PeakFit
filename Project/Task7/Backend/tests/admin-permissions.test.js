const test = require('node:test');
const assert = require('node:assert/strict');
const { hasPermissions, requiredPermissions, canAccessAdminRequest } = require('../src/admin-permissions');

test('full administrators receive all permissions', () => {
  assert.equal(hasPermissions('Admin', ['orders.manage', 'catalog.manage', 'inventory.manage']), true);
  assert.equal(hasPermissions('Super Administrator', ['orders.manage']), true);
});

test('order roles can only access order and assigned reporting actions', () => {
  assert.deepEqual(requiredPermissions('PATCH', '/orders/22/status'), ['orders.manage']);
  assert.equal(canAccessAdminRequest('Order Manager', 'GET', '/orders'), true);
  assert.equal(canAccessAdminRequest('Order Manager', 'PATCH', '/orders/22/status'), true);
  assert.equal(canAccessAdminRequest('Customer Support', 'GET', '/orders/22'), true);
  assert.equal(canAccessAdminRequest('Customer Support', 'PATCH', '/orders/22/status'), false);
  assert.equal(canAccessAdminRequest('Finance Manager', 'GET', '/dashboard'), true);
  assert.equal(canAccessAdminRequest('Finance Manager', 'POST', '/orders'), false);
});

test('catalog and inventory permissions are separated', () => {
  assert.equal(canAccessAdminRequest('Catalog Manager', 'GET', '/products'), true);
  assert.equal(canAccessAdminRequest('Catalog Manager', 'POST', '/categories'), true);
  assert.equal(canAccessAdminRequest('Catalog Manager', 'POST', '/products'), false);
  assert.equal(canAccessAdminRequest('Inventory Manager', 'POST', '/products/10/stock-adjustments'), true);
  assert.equal(canAccessAdminRequest('Inventory Manager', 'GET', '/stock-movements'), true);
  assert.equal(canAccessAdminRequest('Inventory Manager', 'DELETE', '/products/10'), false);
});

test('unknown roles, paths and unsupported methods are denied by default', () => {
  assert.equal(canAccessAdminRequest('Unknown Role', 'GET', '/orders'), false);
  assert.equal(canAccessAdminRequest('Admin', 'GET', '/debug'), false);
  assert.equal(canAccessAdminRequest('Admin', 'POST', '/orders/12/status'), false);
});

test('order roles receive only the PII and finance fields their duties require', () => {
  assert.equal(hasPermissions('Order Manager', ['orders.pii.read', 'orders.financial.read']), true);
  assert.equal(hasPermissions('Fulfillment Manager', ['orders.pii.read']), true);
  assert.equal(hasPermissions('Fulfillment Manager', ['orders.financial.read']), false);
  assert.equal(hasPermissions('Customer Support', ['orders.pii.read']), true);
  assert.equal(hasPermissions('Customer Support', ['orders.financial.read']), false);
  assert.equal(hasPermissions('Finance Manager', ['orders.financial.read']), true);
  assert.equal(hasPermissions('Finance Manager', ['orders.pii.read']), false);
  assert.equal(hasPermissions('Security Auditor', ['orders.pii.read']), false);
  assert.equal(hasPermissions('Security Auditor', ['orders.financial.read']), false);
});
