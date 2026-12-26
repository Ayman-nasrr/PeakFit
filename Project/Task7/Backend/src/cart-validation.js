const { positiveId, integer, cleanString, fail } = require('./validation');

function parseCartLine(input) {
  const productId = positiveId(input?.productId);
  const variantId = positiveId(input?.variantId);
  const variant = cleanString(input?.variant || input?.variantName, 80);
  const sku = cleanString(input?.sku, 60);
  const quantity = integer(input?.quantity, { min: 1, max: 1000 });

  if (!productId) throw fail('Choose a valid product.');
  if (!variantId && !variant && !sku) throw fail('Choose a valid product option.');
  if (!quantity) throw fail('Quantity must be a whole number between 1 and 1000.');

  return { productId, variantId, variant, sku, quantity };
}

module.exports = { parseCartLine };
