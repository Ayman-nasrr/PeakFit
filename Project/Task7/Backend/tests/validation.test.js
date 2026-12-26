const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanString, email, validPassword, positiveId, integer, money, validateVariant } = require('../src/validation');

test('email normalization and validation', () => {
  assert.equal(email('  Student@Example.COM '), 'student@example.com');
  assert.equal(email('not-an-email'), '');
});

test('password policy accepts safe coursework password and rejects weak values', () => {
  assert.equal(validPassword('PeakFit2026'), true);
  assert.equal(validPassword('password'), false);
  assert.equal(validPassword('Short1'), false);
  assert.equal(validPassword('A'.repeat(73) + '1a'), false);
});


test('password policy enforces bcrypt UTF-8 byte limit, not only character count', () => {
  assert.equal(validPassword('Aa123456' + 'é'.repeat(32)), true); // exactly 72 UTF-8 bytes
  assert.equal(validPassword('Aa123456' + 'é'.repeat(33)), false); // 74 UTF-8 bytes
});

test('numeric validators reject malformed or unsafe values', () => {
  assert.equal(positiveId('12'), 12);
  assert.equal(positiveId('-1'), null);
  assert.equal(integer('0', { min: 0 }), 0);
  assert.equal(integer('2.5', { min: 0 }), null);
  assert.equal(money('19.995'), 20);
  assert.equal(money('-3'), null);
});

test('cleanString trims and removes control characters', () => {
  assert.equal(cleanString('  Peak\nFit\u0000 ', 30), 'PeakFit');
});

test('variant validation keeps per-option price and stock', () => {
  assert.deepEqual(validateVariant({ variantName: 'Size M', price: '250.50', stockQuantity: '8' }, 0), {
    id: null, name: 'Size M', size: null, color: null, sku: '', price: 250.5, stock: 8
  });
  assert.throws(() => validateVariant({ variantName: 'Size M', price: '-1', stockQuantity: 8 }, 0));
});
