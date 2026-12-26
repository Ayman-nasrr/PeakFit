const test = require('node:test');
const assert = require('node:assert/strict');
const { orderFilterParts } = require('../src/order-admin-filters');

test('roles without PII permission can search orders by order number only', () => {
  const result = orderFilterParts({ q: 'PF-123', status: 'All', paymentStatus: 'All' }, { canViewPii: false, canViewFinancials: false });
  assert.match(result.where, /CONVERT\(NVARCHAR\(20\), o\.order_id\) LIKE \?/);
  assert.doesNotMatch(result.where, /c\.full_name|c\.email/);
  assert.deepEqual(result.params, ['%PF-123%']);
});

test('authorized PII roles can search customer name and email', () => {
  const result = orderFilterParts({ q: 'alex@example.test' }, { canViewPii: true, canViewFinancials: false });
  assert.match(result.where, /c\.full_name LIKE \?/);
  assert.match(result.where, /c\.email LIKE \?/);
  assert.equal(result.params.length, 3);
});

test('roles without financial permission cannot probe payment states', () => {
  assert.throws(
    () => orderFilterParts({ paymentStatus: 'Paid' }, { canViewPii: false, canViewFinancials: false }),
    (error) => error.status === 403
  );
});

test('finance-authorized roles can filter by a supported payment status', () => {
  const result = orderFilterParts({ paymentStatus: 'Paid' }, { canViewFinancials: true });
  assert.match(result.where, /SELECT TOP \(1\) p\.payment_status FROM payments/);
  assert.deepEqual(result.params, ['Paid']);
});

test('order filter rejects invalid status and date ranges', () => {
  assert.throws(() => orderFilterParts({ status: 'Unknown' }), /valid order status/);
  assert.throws(() => orderFilterParts({ dateFrom: '2026-12-10', dateTo: '2026-12-01' }), /cannot be after/);
});

