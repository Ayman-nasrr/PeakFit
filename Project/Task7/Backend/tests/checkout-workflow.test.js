const test = require('node:test');
const assert = require('node:assert/strict');
const { PAYMENT_METHODS, parseCheckoutRequest, calculateCheckoutTotals } = require('../src/checkout-workflow');

test('checkout accepts a saved address, shipping method, payment method and normalized coupon code', () => {
  assert.deepEqual(parseCheckoutRequest({ addressId: '12', shippingMethodId: 3, paymentMethod: 'Cash on Delivery', couponCode: ' welcome10 ' }), {
    addressId: 12, shippingMethodId: 3, paymentMethod: 'Cash on Delivery', couponCode: 'WELCOME10'
  });
  assert.deepEqual(PAYMENT_METHODS, ['Cash on Delivery', 'Paymob Test']);
});

test('checkout rejects missing or invalid delivery details', () => {
  assert.throws(() => parseCheckoutRequest({ shippingMethodId: 1, paymentMethod: 'Cash on Delivery' }), /saved delivery address/);
  assert.throws(() => parseCheckoutRequest({ addressId: 1, paymentMethod: 'Cash on Delivery' }), /delivery method/);
  assert.throws(() => parseCheckoutRequest({ addressId: 1, shippingMethodId: 1, paymentMethod: 'Card' }), /Paymob test/);
});

test('server totals calculate subtotal, capped discount, tax, shipping and final amount to two decimals', () => {
  const totals = calculateCheckoutTotals([
    { unit_price: 1299.99, quantity: 2 },
    { unit_price: 349.5, quantity: 1 }
  ], 70.25, 100, 0.14);
  assert.deepEqual(totals, {
    subtotal: 2949.48, discountAmount: 100, taxableAmount: 2849.48,
    taxRate: 0.14, taxAmount: 398.93, shippingFee: 70.25, total: 3318.66
  });
});

test('discount cannot exceed subtotal and zero-tax configuration remains valid', () => {
  const totals = calculateCheckoutTotals([{ unit_price: 100, quantity: 1 }], 10, 500, 0);
  assert.equal(totals.discountAmount, 100);
  assert.equal(totals.taxAmount, 0);
  assert.equal(totals.total, 10);
});

test('checkout refuses empty carts, invalid quantities, fees, discounts and tax rates', () => {
  assert.throws(() => calculateCheckoutTotals([], 40), /cart is empty/i);
  assert.throws(() => calculateCheckoutTotals([{ unit_price: 100, quantity: 0 }], 40), /cart items are invalid/i);
  assert.throws(() => calculateCheckoutTotals([{ unit_price: 100, quantity: 1 }], -1), /delivery fee is invalid/i);
  assert.throws(() => calculateCheckoutTotals([{ unit_price: 100, quantity: 1 }], 0, -1, 0.14), /coupon discount is invalid/i);
  assert.throws(() => calculateCheckoutTotals([{ unit_price: 100, quantity: 1 }], 0, 0, 1.4), /tax rate is invalid/i);
});

