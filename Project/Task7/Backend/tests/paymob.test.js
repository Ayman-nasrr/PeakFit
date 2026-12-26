const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { PAYMOB_METHOD, isPaymobConfigured, checkoutUrl, verifyTransactionPostHmac } = require('../src/paymob');
const { PAYMENT_METHODS } = require('../src/checkout-workflow');

const secret = 'coursework-test-hmac-secret';
const transaction = {
  amount_cents: 123450,
  created_at: '2026-12-14T10:00:00Z',
  currency: 'EGP',
  error_occured: false,
  has_parent_transaction: false,
  id: 975310,
  integration_id: 4210,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 86420 },
  owner: 100,
  pending: false,
  source_data: { pan: '2346', sub_type: 'VISA', type: 'card' },
  success: true
};
const signedFields = [
  transaction.amount_cents, transaction.created_at, transaction.currency, transaction.error_occured,
  transaction.has_parent_transaction, transaction.id, transaction.integration_id, transaction.is_3d_secure,
  transaction.is_auth, transaction.is_capture, transaction.is_refunded, transaction.is_standalone_payment,
  transaction.is_voided, transaction.order.id, transaction.owner, transaction.pending,
  transaction.source_data.pan, transaction.source_data.sub_type, transaction.source_data.type, transaction.success
];
const signature = crypto.createHmac('sha512', secret).update(signedFields.map(String).join('')).digest('hex');

test('Paymob transaction callback HMAC validates the documented signed fields', () => {
  assert.equal(verifyTransactionPostHmac(transaction, signature, secret), true);
  assert.equal(verifyTransactionPostHmac({ ...transaction, amount_cents: 123451 }, signature, secret), false);
  assert.equal(verifyTransactionPostHmac({ ...transaction, source_data: {} }, signature, secret), false);
  assert.equal(verifyTransactionPostHmac(transaction, 'invalid', secret), false);
});

test('Paymob configuration accepts test keys only and requires an HTTPS callback origin', () => {
  const env = {
    PAYMOB_BASE_URL: 'https://accept.paymob.com',
    PAYMOB_SECRET_KEY: 'sk_test_coursework',
    PAYMOB_PUBLIC_KEY: 'pk_test_coursework',
    PAYMOB_HMAC_SECRET: secret,
    PAYMOB_INTEGRATION_ID_CARD: '4210',
    APP_BASE_URL: 'https://demo.example.test'
  };
  assert.equal(isPaymobConfigured(env), true);
  assert.equal(isPaymobConfigured({ ...env, PAYMOB_SECRET_KEY: 'sk_live_coursework' }), false);
  assert.equal(isPaymobConfigured({ ...env, APP_BASE_URL: 'http://localhost:3000' }), false);
});

test('Paymob hosted checkout URL contains only the public key and single-use client secret', () => {
  const url = new URL(checkoutUrl('https://accept.paymob.com', 'pk_test_demo', 'client secret'));
  assert.equal(url.origin, 'https://accept.paymob.com');
  assert.equal(url.pathname, '/unifiedcheckout/');
  assert.equal(url.searchParams.get('publicKey'), 'pk_test_demo');
  assert.equal(url.searchParams.get('clientSecret'), 'client secret');
});

test('checkout supports Paymob test mode and Cash on Delivery', () => {
  assert.equal(PAYMOB_METHOD, 'Paymob Test');
  assert.deepEqual(PAYMENT_METHODS, ['Cash on Delivery', 'Paymob Test']);
});
