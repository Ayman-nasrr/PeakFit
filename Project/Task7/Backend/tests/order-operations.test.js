const test = require('node:test');
const assert = require('node:assert/strict');
const { isSandboxPaymentRefundable, requiresVerifiedProviderRefund } = require('../src/order-operations');

test('cancelled Sandbox Demo payments are eligible for a simulated refund record', () => {
  assert.equal(isSandboxPaymentRefundable({ payment_method: 'Sandbox Demo', payment_status: 'Paid' }), true);
});

test('COD and real gateway payments are never auto-refunded by the Section 9 helper', () => {
  assert.equal(isSandboxPaymentRefundable({ payment_method: 'Cash on Delivery', payment_status: 'Pending' }), false);
  assert.equal(isSandboxPaymentRefundable({ payment_method: 'Paymob', payment_status: 'Paid' }), false);
  assert.equal(isSandboxPaymentRefundable({ payment_method: 'Sandbox Demo', payment_status: 'Failed' }), false);
});


test('paid Paymob orders require a verified provider refund before cancellation', () => {
  assert.equal(requiresVerifiedProviderRefund({ payment_method: 'Paymob Test', payment_status: 'Paid' }), true);
  assert.equal(requiresVerifiedProviderRefund({ payment_method: 'Paymob Test', payment_status: 'Pending' }), false);
  assert.equal(requiresVerifiedProviderRefund({ payment_method: 'Cash on Delivery', payment_status: 'Paid' }), false);
  assert.equal(requiresVerifiedProviderRefund({ payment_method: 'Sandbox Demo', payment_status: 'Paid' }), false);
});
