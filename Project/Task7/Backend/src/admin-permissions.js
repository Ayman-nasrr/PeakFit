const ROLE_PERMISSIONS = Object.freeze({
  Admin: Object.freeze(['*']),
  'Super Administrator': Object.freeze(['*']),
  'Catalog Manager': Object.freeze(['catalog.read', 'catalog.manage']),
  'Content Manager': Object.freeze(['catalog.read', 'catalog.manage']),
  'Marketing Manager': Object.freeze(['catalog.read']),
  'Inventory Manager': Object.freeze(['catalog.read', 'inventory.read', 'inventory.manage']),
  'Order Manager': Object.freeze(['dashboard.read', 'orders.read', 'orders.manage', 'orders.pii.read', 'orders.financial.read']),
  'Fulfillment Manager': Object.freeze(['orders.read', 'orders.manage', 'orders.pii.read']),
  'Customer Support': Object.freeze(['orders.read', 'orders.pii.read']),
  'Finance Manager': Object.freeze(['dashboard.read', 'orders.read', 'orders.financial.read']),
  'Security Auditor': Object.freeze(['orders.read', 'catalog.read', 'inventory.read'])
});

function hasPermissions(role, required = []) {
  const granted = ROLE_PERMISSIONS[role] || [];
  return granted.includes('*') || required.every((permission) => granted.includes(permission));
}

function requiredPermissions(method, path) {
  const verb = String(method || 'GET').toUpperCase();
  const route = String(path || '').replace(/\/+$/, '') || '/';
  if (verb === 'GET' && route === '/dashboard') return ['dashboard.read'];
  if (/^\/orders(?:\/\d+)?$/.test(route) && verb === 'GET') return ['orders.read'];
  if (/^\/orders\/\d+\/status$/.test(route) && verb === 'PATCH') return ['orders.manage'];
  if (route === '/orders' || route.startsWith('/orders/')) return [];

  if (verb === 'GET' && route === '/stock-movements') return ['inventory.read'];
  if (verb === 'POST' && /^\/products\/\d+\/stock-adjustments$/.test(route)) return ['inventory.manage'];
  if (verb === 'PATCH' && /^\/products\/\d+\/low-stock-threshold$/.test(route)) return ['inventory.manage'];
  if (route === '/stock-movements' || /\/stock-adjustments$/.test(route) || /\/low-stock-threshold$/.test(route)) return [];

  if ((route === '/products' || /^\/products\/\d+$/.test(route) || /^\/products\/\d+\/images(?:\/\d+\/main|\/\d+)?$/.test(route)) && verb === 'GET') {
    return ['catalog.read'];
  }
  if (verb === 'POST' && route === '/products') return ['catalog.manage', 'inventory.manage'];
  if (verb === 'PUT' && /^\/products\/\d+$/.test(route)) return ['catalog.manage', 'inventory.manage'];
  if (verb === 'DELETE' && /^\/products\/\d+$/.test(route)) return ['catalog.manage'];
  if (verb === 'POST' && /^\/products\/\d+\/images$/.test(route)) return ['catalog.manage'];
  if ((verb === 'PATCH' && /^\/products\/\d+\/images\/\d+\/main$/.test(route)) ||
      (verb === 'DELETE' && /^\/products\/\d+\/images\/\d+$/.test(route))) return ['catalog.manage'];

  if ((route === '/categories' || /^\/categories\/\d+$/.test(route)) && verb === 'GET') return ['catalog.read'];
  if (verb === 'POST' && route === '/categories') return ['catalog.manage'];
  if ((verb === 'PUT' || verb === 'DELETE') && /^\/categories\/\d+$/.test(route)) return ['catalog.manage'];
  return [];
}

function canAccessAdminRequest(role, method, path) {
  const required = requiredPermissions(method, path);
  return required.length > 0 && hasPermissions(role, required);
}

function authorizeAdminRequest(req, res, next) {
  if (!canAccessAdminRequest(req.user?.adminRole, req.method, req.path)) {
    return res.status(403).json({ error: 'Your administrator role does not have permission to perform this action.' });
  }
  next();
}

module.exports = { ROLE_PERMISSIONS, hasPermissions, requiredPermissions, canAccessAdminRequest, authorizeAdminRequest };
