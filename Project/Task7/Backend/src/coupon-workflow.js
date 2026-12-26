const { cleanString, fail } = require('./validation');
const { roundMoney } = require('./checkout-workflow');

function normalizeCouponCode(value) {
  return cleanString(value, 40).toUpperCase();
}

function validateCoupon(coupon, { subtotal, totalUsageCount = 0, customerUsageCount = 0, now = new Date() } = {}) {
  if (!coupon || !coupon.is_active) throw fail('This coupon is invalid or inactive.', 422);
  const startsAt = new Date(coupon.starts_at);
  const expiresAt = new Date(coupon.expires_at);
  const current = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(expiresAt.getTime()) || current < startsAt || current > expiresAt) {
    throw fail('This coupon is outside its valid date range.', 422);
  }
  const orderSubtotal = Number(subtotal);
  if (!Number.isFinite(orderSubtotal) || orderSubtotal < Number(coupon.minimum_order_value || 0)) {
    throw fail(`This coupon requires a minimum order of EGP ${Number(coupon.minimum_order_value || 0).toFixed(2)}.`, 422);
  }
  if (coupon.usage_limit !== null && coupon.usage_limit !== undefined && Number(totalUsageCount) >= Number(coupon.usage_limit)) {
    throw fail('This coupon has reached its total usage limit.', 422);
  }
  if (coupon.per_customer_limit !== null && coupon.per_customer_limit !== undefined && Number(customerUsageCount) >= Number(coupon.per_customer_limit)) {
    throw fail('You have already used this coupon the maximum allowed number of times.', 422);
  }

  const type = String(coupon.discount_type);
  const value = Number(coupon.discount_value);
  let discount = type === 'Percentage' ? orderSubtotal * (value / 100) : type === 'Fixed' ? value : NaN;
  if (!Number.isFinite(discount) || discount < 0) throw fail('The coupon configuration is invalid.', 500);
  if (coupon.maximum_discount_amount !== null && coupon.maximum_discount_amount !== undefined) {
    discount = Math.min(discount, Number(coupon.maximum_discount_amount));
  }
  discount = roundMoney(Math.min(orderSubtotal, discount));
  return { couponId: Number(coupon.coupon_id), code: String(coupon.code), discountAmount: discount };
}

module.exports = { normalizeCouponCode, validateCoupon };
