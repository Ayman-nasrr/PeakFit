const test = require('node:test');
const assert = require('node:assert/strict');
const { convertStatement, replaceQuestionMarks } = require('../src/sqlserver-query');

test('converts positional parameters without changing question marks inside strings or comments', () => {
  const source = "SELECT '?' AS literal, name FROM customers WHERE customer_id = ? -- ignore ?\n AND email = ?";
  const converted = convertStatement(source, [12, 'a@example.com']);
  assert.equal(converted.text, "SELECT '?' AS literal, name FROM customers WHERE customer_id = @p0 -- ignore ?\n AND email = @p1");
  assert.deepEqual(converted.params, [12, 'a@example.com']);
});

test('converts MySQL LIMIT/OFFSET argument order to SQL Server OFFSET/FETCH', () => {
  const converted = convertStatement('SELECT product_id FROM products ORDER BY product_id LIMIT ? OFFSET ?', [10, 20]);
  assert.equal(converted.text, 'SELECT product_id FROM products ORDER BY product_id OFFSET @p0 ROWS FETCH NEXT @p1 ROWS ONLY');
  assert.deepEqual(converted.params, [20, 10]);
});

test('adds OUTPUT INSERTED identity to supported insert statements', () => {
  const converted = convertStatement('INSERT INTO customers (full_name, email) VALUES (?, ?)', ['Test User', 'test@example.com']);
  assert.equal(converted.text, 'INSERT INTO customers (full_name, email) OUTPUT INSERTED.customer_id AS insertId VALUES (@p0, @p1)');
});

test('supports dbo-qualified inserts and does not duplicate OUTPUT', () => {
  const source = 'INSERT INTO [dbo].[products] ([sku]) OUTPUT INSERTED.product_id AS insertId VALUES (?)';
  const converted = convertStatement(source, ['SKU-1']);
  assert.equal(converted.text, 'INSERT INTO [dbo].[products] ([sku]) OUTPUT INSERTED.product_id AS insertId VALUES (@p0)');
});

test('throws when placeholder and parameter counts do not match', () => {
  assert.throws(() => convertStatement('SELECT * FROM customers WHERE customer_id = ?', []), /parameter mismatch/);
});

test('handles bracketed identifiers and double-quoted text safely', () => {
  const converted = replaceQuestionMarks('SELECT [what?], "value?" FROM [dbo].[customers] WHERE [customer_id] = ?');
  assert.equal(converted.text, 'SELECT [what?], "value?" FROM [dbo].[customers] WHERE [customer_id] = @p0');
  assert.equal(converted.count, 1);
});
