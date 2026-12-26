const test = require('node:test');
const assert = require('node:assert/strict');
const { ORDER_STATUSES, canTransitionOrderStatus, nextOrderStatuses } = require('../src/order-workflow');

test('order workflow exposes only database-supported statuses', () => {
  assert.deepEqual(ORDER_STATUSES, ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']);
});

test('pending orders can be processed or cancelled', () => {
  assert.deepEqual(nextOrderStatuses('Pending'), ['Processing', 'Cancelled']);
  assert.equal(canTransitionOrderStatus('Pending', 'Processing'), true);
  assert.equal(canTransitionOrderStatus('Pending', 'Cancelled'), true);
});

test('processing orders can be shipped or cancelled', () => {
  assert.deepEqual(nextOrderStatuses('Processing'), ['Shipped', 'Cancelled']);
  assert.equal(canTransitionOrderStatus('Processing', 'Shipped'), true);
  assert.equal(canTransitionOrderStatus('Processing', 'Delivered'), false);
});

test('shipped orders can only be marked delivered', () => {
  assert.deepEqual(nextOrderStatuses('Shipped'), ['Delivered']);
  assert.equal(canTransitionOrderStatus('Shipped', 'Delivered'), true);
  assert.equal(canTransitionOrderStatus('Shipped', 'Cancelled'), false);
});

test('delivered and cancelled orders are terminal', () => {
  assert.deepEqual(nextOrderStatuses('Delivered'), []);
  assert.deepEqual(nextOrderStatuses('Cancelled'), []);
  assert.equal(canTransitionOrderStatus('Delivered', 'Processing'), false);
  assert.equal(canTransitionOrderStatus('Cancelled', 'Pending'), false);
});

test('unknown statuses and transitions are rejected', () => {
  assert.equal(canTransitionOrderStatus('Unknown', 'Pending'), false);
  assert.equal(canTransitionOrderStatus('Pending', 'Unknown'), false);
});
