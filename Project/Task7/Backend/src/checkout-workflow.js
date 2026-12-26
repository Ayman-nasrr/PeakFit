const { cleanString, positiveId, fail } = require('./validation');

const PAYMENT_METHODS = Object.freeze(['Cash on Delivery', 'Paymob Test']);

function parseCheckoutRequest(body = {}) {
  const addressId = positiveId(body.addressId);
  const shippingMethodId = positiveId(body.shippingMethodId);
  const paymentMethod = cleanString(body.paymentMethod, 30);
  const couponCode = cleanString(body.couponCode, 40).toUpperCase();

  if (!addressId) throw fail('Choose a saved delivery address.');
  if (!shippingMethodId) throw fail('Choose a delivery method.');
  if (!PAYMENT_METHODS.includes(paymentMethod) && paymentMethod !== 'Sandbox Demo') throw fail('Choose Cash on Delivery, Paymob test checkout, or the local demo card option.');
  return { addressId, shippingMethodId, paymentMethod, couponCode };
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function calculateCheckoutTotals(lines, shippingFee, discountAmount = 0, taxRate = 0.14) {
  if (!Array.isArray(lines) || !lines.length) throw fail('Your cart is empty.', 409);
  const fee = Number(shippingFee);
  const discount = Number(discountAmount);
  const rate = Number(taxRate);
  if (!Number.isFinite(fee) || fee < 0) throw fail('The selected delivery fee is invalid.', 409);
  if (!Number.isFinite(discount) || discount < 0) throw fail('The coupon discount is invalid.', 409);
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) throw fail('The configured tax rate is invalid.', 500);

  const subtotalCents = lines.reduce((sum, line) => {
    const price = Number(line.unit_price);
    const quantity = Number(line.quantity);
    if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(quantity) || quantity < 1) {
      throw fail('One or more cart items are invalid. Refresh your cart and try again.', 409);
    }
    return sum + Math.round(price * 100) * quantity;
  }, 0);
  const shippingCents = Math.round(fee * 100);
  const boundedDiscountCents = Math.min(subtotalCents, Math.round(discount * 100));
  const taxableBaseCents = subtotalCents - boundedDiscountCents;
  const taxCents = Math.round(taxableBaseCents * rate);
  const totalCents = taxableBaseCents + taxCents + shippingCents;

  return {
    subtotal: subtotalCents / 100,
    discountAmount: boundedDiscountCents / 100,
    taxableAmount: taxableBaseCents / 100,
    taxRate: rate,
    taxAmount: taxCents / 100,
    shippingFee: shippingCents / 100,
    total: totalCents / 100
  };
}

module.exports = { PAYMENT_METHODS, parseCheckoutRequest, calculateCheckoutTotals, roundMoney };

