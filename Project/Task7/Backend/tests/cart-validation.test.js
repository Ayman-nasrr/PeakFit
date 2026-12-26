const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCartLine } = require('../src/cart-validation');

test('cart line accepts a product and selected variant', () => {
  assert.deepEqual(parseCartLine({ productId: '2024', variantId: '42', quantity: '2' }), {
    productId: 2024, variantId: 42, variant: '', sku: '', quantity: 2
  });
});

test('cart line supports legacy guest items identified by variant name or SKU', () => {
  assert.deepEqual(parseCartLine({ productId: 2024, variant: 'Standard', sku: 'OUT-MAT-BASE', quantity: 1 }), {
    productId: 2024, variantId: null, variant: 'Standard', sku: 'OUT-MAT-BASE', quantity: 1
  });
});

test('cart line rejects invalid products and missing options', () => {
  assert.throws(() => parseCartLine({ productId: 0, variantId: 42, quantity: 1 }), /valid product/i);
  assert.throws(() => parseCartLine({ productId: 2024, quantity: 1 }), /product option/i);
});

test('cart line rejects invalid quantities', () => {
  assert.throws(() => parseCartLine({ productId: 2024, variantId: 42, quantity: 0 }), /quantity/i);
  assert.throws(() => parseCartLine({ productId: 2024, variantId: 42, quantity: 1.5 }), /quantity/i);
  assert.throws(() => parseCartLine({ productId: 2024, variantId: 42, quantity: 1001 }), /quantity/i);
});
