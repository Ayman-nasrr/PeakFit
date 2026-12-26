const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCouponCode, validateCoupon } = require('../src/coupon-workflow');

const now = new Date('2026-12-09T12:00:00Z');
const baseCoupon = {
  coupon_id: 7, code: 'WELCOME10', is_active: true, discount_type: 'Percentage', discount_value: 10,
  minimum_order_value: 300, maximum_discount_amount: 100, starts_at: '2026-12-01T00:00:00Z',
  expires_at: '2027-01-01T00:00:00Z', usage_limit: 100, per_customer_limit: 1
};

test('coupon codes are trimmed and normalized to uppercase', () => {
  assert.equal(normalizeCouponCode('  peakfit50 '), 'PEAKFIT50');
  assert.equal(normalizeCouponCode(''), '');
});

test('percentage coupon applies a maximum discount cap', () => {
  const applied = validateCoupon(baseCoupon, { subtotal: 2000, now });
  assert.deepEqual(applied, { couponId: 7, code: 'WELCOME10', discountAmount: 100 });
});

test('fixed coupon discount is limited to the subtotal', () => {
  const applied = validateCoupon({ ...baseCoupon, discount_type: 'Fixed', discount_value: 500, maximum_discount_amount: null }, { subtotal: 350, now });
  assert.equal(applied.discountAmount, 350);
});

test('coupon rejects inactive, not-yet-valid and expired codes', () => {
  assert.throws(() => validateCoupon({ ...baseCoupon, is_active: false }, { subtotal: 500, now }), /invalid or inactive/);
  assert.throws(() => validateCoupon({ ...baseCoupon, starts_at: '2026-12-10T00:00:00Z' }, { subtotal: 500, now }), /valid date range/);
  assert.throws(() => validateCoupon({ ...baseCoupon, expires_at: '2026-12-08T00:00:00Z' }, { subtotal: 500, now }), /valid date range/);
});

test('coupon enforces minimum order and global usage limits', () => {
  assert.throws(() => validateCoupon(baseCoupon, { subtotal: 100, now }), /minimum order/);
  assert.throws(() => validateCoupon(baseCoupon, { subtotal: 500, totalUsageCount: 100, now }), /total usage limit/);
});

test('coupon enforces per-customer usage limits', () => {
  assert.throws(() => validateCoupon(baseCoupon, { subtotal: 500, customerUsageCount: 1, now }), /maximum allowed number/);
});
