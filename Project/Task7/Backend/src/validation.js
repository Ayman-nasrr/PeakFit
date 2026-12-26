const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

function cleanString(value, max = 255) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/[\u0000-\u001F\u007F]/g, '').slice(0, max);
}
function email(value) {
  const normalized = cleanString(value, 150).toLowerCase();
  return EMAIL_RE.test(normalized) ? normalized : '';
}
function validPassword(value) {
  return typeof value === 'string' && PASSWORD_RE.test(value) && Buffer.byteLength(value, 'utf8') <= 72;
}
function positiveId(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || typeof value === 'boolean') return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}
function integer(value, { min = 0, max = 2147483647 } = {}) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || typeof value === 'boolean') return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : null;
}
function money(value) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || typeof value === 'boolean') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 99999999.99
    ? Math.round(parsed * 100) / 100 : null;
}
function fail(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  error.expose = true;
  return error;
}
function requireText(value, label, max = 120, min = 1) {
  const result = cleanString(value, max);
  if (result.length < min) throw fail(`${label} is required.`);
  return result;
}
function validatePassword(value, label = 'Password') {
  if (!validPassword(value)) {
    throw fail(`${label} must be at least 8 characters, no more than 72 UTF-8 bytes, and include uppercase, lowercase and a number.`);
  }
  return value;
}
function validateVariant(input, index) {
  const name = requireText(input?.variantName || input?.name, `Variant ${index + 1} name`, 80);
  const price = money(input?.price);
  const stock = integer(input?.stockQuantity ?? input?.stock, { min: 0, max: 1000000 });
  if (price === null) throw fail(`Enter a valid non-negative price for ${name}.`);
  if (stock === null) throw fail(`Enter a whole-number stock quantity for ${name}.`);
  return {
    id: positiveId(input?.variantId || input?.id),
    name,
    size: cleanString(input?.size, 40) || null,
    color: cleanString(input?.color, 40) || null,
    sku: cleanString(input?.variantSku || input?.sku, 60),
    price,
    stock
  };
}

module.exports = {
  cleanString, email, validPassword, positiveId, integer, money, fail,
  requireText, validatePassword, validateVariant
};
