import { initializeCart } from '../cart/cart-store.js';

const $ = (selector, root = document) => root.querySelector(selector);
const state = { addresses: [], methods: [], cart: null, taxRate: 0.14, couponCode: '', quote: null, quoteBusy: false };

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function money(value) {
  return 'EGP ' + Number(value || 0).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function showStatus(message, error = false) {
  const box = $('#checkout-status');
  box.textContent = message;
  box.classList.toggle('checkout-status--error', error);
  box.hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin', ...options,
    headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) {
    location.replace('/login.html?next=%2Fcheckout.html');
    throw new Error('Please sign in to continue to checkout.');
  }
  if (!response.ok) throw new Error(payload.error || payload.message || 'The request could not be completed.');
  return payload;
}
function selectedAddressId() {
  return Number($('#checkout-form input[name="addressId"]:checked')?.value || 0);
}
function selectedShippingMethod() {
  const id = Number($('#shipping-method').value);
  return state.methods.find((item) => Number(item.shipping_method_id) === id) || null;
}
function renderAddresses() {
  const host = $('#checkout-addresses');
  host.replaceChildren();
  state.addresses.forEach((address, index) => {
    const label = document.createElement('label');
    label.className = 'checkout-address-choice' + (Boolean(address.is_default) ? ' is-selected' : '');
    label.innerHTML = `
      <input type="radio" name="addressId" value="${Number(address.address_id)}" ${Boolean(address.is_default) || (!state.addresses.some((item) => item.is_default) && index === 0) ? 'checked' : ''} required>
      <span class="checkout-address-copy"><strong>${escapeHtml(address.recipient_name)}</strong><span>${escapeHtml(address.phone)}</span><span>${escapeHtml(address.street_address)}, ${escapeHtml(address.area)}, ${escapeHtml(address.city)}</span>${address.postal_code ? `<small>Postal code: ${escapeHtml(address.postal_code)}</small>` : ''}</span>
      ${Boolean(address.is_default) ? '<span class="checkout-default-label">DEFAULT</span>' : ''}`;
    host.append(label);
  });
}
function updateAddressSelection() {
  document.querySelectorAll('.checkout-address-choice').forEach((label) => {
    label.classList.toggle('is-selected', Boolean(label.querySelector('input')?.checked));
  });
}
function renderShippingMethods() {
  const select = $('#shipping-method');
  select.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Choose a delivery method';
  placeholder.disabled = true;
  placeholder.selected = true;
  select.append(placeholder);
  state.methods.forEach((method) => {
    const option = document.createElement('option');
    option.value = String(method.shipping_method_id);
    option.textContent = `${method.method_name} — ${money(method.fee)} (${method.estimated_days})`;
    select.append(option);
  });
  if (state.methods.length) select.value = String(state.methods[0].shipping_method_id);
  updateShippingEstimate();
}
function updateShippingEstimate() {
  const method = selectedShippingMethod();
  $('#shipping-estimate').textContent = method ? `Estimated delivery: ${method.estimated_days}. Delivery fee: ${money(method.fee)}.` : '';
  state.quote = null;
  renderSummary();
  if (method) refreshQuote({ keepCoupon: true }).catch((error) => showStatus(error.message, true));
}
function renderSummary() {
  const items = state.cart?.items || [];
  const subtotal = Number(state.quote?.totals?.subtotal ?? state.cart?.summary?.subtotal ?? 0);
  const method = selectedShippingMethod();
  const shipping = Number(state.quote?.totals?.shippingFee ?? method?.fee ?? 0);
  const discount = Number(state.quote?.totals?.discountAmount || 0);
  const tax = Number(state.quote?.totals?.taxAmount ?? Math.round((subtotal - discount) * state.taxRate * 100) / 100);
  const total = Number(state.quote?.totals?.total ?? (subtotal - discount + tax + shipping));
  $('#checkout-items').innerHTML = items.map((item) => `
    <div class="checkout-summary-item"><div><strong>${escapeHtml(item.productName)}</strong><small>${escapeHtml(item.variant || 'Standard')} × ${Number(item.quantity)}</small></div><b>${money(Number(item.unitPrice) * Number(item.quantity))}</b></div>`).join('');
  $('#checkout-subtotal').textContent = money(subtotal);
  $('#checkout-discount').textContent = `− ${money(discount)}`;
  $('#checkout-tax').textContent = money(tax);
  $('#checkout-shipping').textContent = money(shipping);
  $('#checkout-total').textContent = money(total);
}
async function refreshQuote({ keepCoupon = false } = {}) {
  const method = selectedShippingMethod();
  if (!method) { state.quote = null; renderSummary(); return; }
  if (!keepCoupon) state.couponCode = '';
  const couponCode = state.couponCode;
  const payload = await api('/api/account/checkout/quote', {
    method: 'POST', body: JSON.stringify({ shippingMethodId: method.shipping_method_id, couponCode })
  });
  state.quote = payload;
  state.taxRate = Number(payload.taxRate ?? state.taxRate);
  renderSummary();
  if (couponCode && payload.coupon) $('#coupon-message').textContent = `${payload.coupon.code} applied. You save ${money(payload.coupon.discountAmount)}.`;
  else if (!couponCode) $('#coupon-message').textContent = '';
}
async function applyCoupon() {
  const code = $('#coupon-code').value.trim().toUpperCase();
  if (!code) { state.couponCode = ''; state.quote = null; $('#coupon-message').textContent = 'Enter a coupon code.'; renderSummary(); return; }
  const button = $('#apply-coupon');
  button.disabled = true; button.textContent = 'Checking…';
  try {
    state.couponCode = code;
    await refreshQuote({ keepCoupon: true });
    if (!state.quote?.coupon) throw new Error('The coupon was not applied.');
  } catch (error) {
    state.couponCode = '';
    state.quote = null;
    $('#coupon-message').textContent = error.message;
    renderSummary();
  } finally { button.disabled = false; button.textContent = 'Apply'; }
}
function renderPaymentSelection() {
  document.querySelectorAll('.checkout-choice').forEach((label) => {
    label.classList.toggle('is-selected', Boolean(label.querySelector('input')?.checked));
  });
  $('#demo-card-fields').hidden = $('#checkout-form input[name="paymentMethod"]:checked')?.value !== 'Sandbox Demo';
}
function validateDemoCard() {
  const number = $('#demo-card-number').value.replace(/\s+/g, '');
  const expiry = $('#demo-card-expiry').value.trim();
  const cvv = $('#demo-card-cvv').value.trim();
  const now = new Date();
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  const expiryYear = match ? 2000 + Number(match[2]) : 0;
  const expiryMonth = match ? Number(match[1]) : 0;
  const expiryValid = Boolean(match) && (expiryYear > now.getFullYear()
    || (expiryYear === now.getFullYear() && expiryMonth >= now.getMonth() + 1));
  if (!/^\d{16}$/.test(number)) {
    showStatus('Enter a test card number containing exactly 16 digits. Use test details only, never a real card.', true);
    $('#demo-card-number').focus();
    return false;
  }
  if (!/^\d{3}$/.test(cvv)) {
    showStatus('CVV must contain exactly 3 digits.', true);
    $('#demo-card-cvv').focus();
    return false;
  }
  if (!expiryValid) {
    showStatus('Enter a valid future expiry date in MM/YY format.', true);
    $('#demo-card-expiry').focus();
    return false;
  }
  $('#demo-card-number').value = '';
  $('#demo-card-expiry').value = '';
  $('#demo-card-cvv').value = '';
  return true;
}
function attachDemoCardInputRules() {
  const number = $('#demo-card-number');
  const expiry = $('#demo-card-expiry');
  const cvv = $('#demo-card-cvv');
  number.addEventListener('input', () => { number.value = number.value.replace(/\D/g, '').slice(0, 16); });
  cvv.addEventListener('input', () => { cvv.value = cvv.value.replace(/\D/g, '').slice(0, 3); });
  expiry.addEventListener('input', () => {
    const digits = expiry.value.replace(/\D/g, '').slice(0, 4);
    expiry.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  });
}
async function loadCheckout() {
  const sessionResponse = await fetch('/api/auth/me', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  const session = sessionResponse.ok ? await sessionResponse.json() : null;
  if (!session?.user || session.user.role !== 'Customer') {
    location.replace('/login.html?next=%2Fcheckout.html');
    return;
  }

  const initialized = await initializeCart();
  if (!initialized.ok && initialized.accountCart) throw new Error(initialized.message || 'Your saved cart could not be loaded.');
  const data = await api('/api/account/checkout');
  state.addresses = Array.isArray(data.addresses) ? data.addresses : [];
  state.methods = Array.isArray(data.shippingMethods) ? data.shippingMethods : [];
  state.cart = data.cart || { items: [], summary: { subtotal: 0, itemCount: 0 } };
  state.taxRate = Number(data.taxRate ?? 0.14);
  const sandboxCardChoice = $('#sandbox-card-choice');
  if (sandboxCardChoice && data.demoCardPaymentAvailable) { sandboxCardChoice.disabled = false; sandboxCardChoice.closest('.checkout-choice')?.classList.remove('checkout-choice--disabled'); }

  if (!state.cart.items?.length) { $('#checkout-empty').hidden = false; return; }
  if (!state.addresses.length) { $('#checkout-no-address').hidden = false; return; }
  if (!state.methods.length) throw new Error('No delivery methods are currently available. Please contact the store administrator.');

  renderAddresses();
  renderShippingMethods();
  renderSummary();
  $('#checkout-layout').hidden = false;
  $('#checkout-addresses').addEventListener('change', updateAddressSelection);
  $('#shipping-method').addEventListener('change', updateShippingEstimate);
  document.querySelectorAll('input[name="paymentMethod"]').forEach((input) => input.addEventListener('change', renderPaymentSelection));
  renderPaymentSelection();
  $('#checkout-form').addEventListener('submit', placeOrder);
  attachDemoCardInputRules();
  $('#apply-coupon').addEventListener('click', applyCoupon);
  $('#coupon-code').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); applyCoupon(); } });
}
async function placeOrder(event) {
  event.preventDefault();
  const button = $('#place-order-button');
  const addressId = selectedAddressId();
  const method = selectedShippingMethod();
  const paymentMethod = $('#checkout-form input[name="paymentMethod"]:checked')?.value;
  if (!addressId) return showStatus('Choose a delivery address before placing your order.', true);
  if (!method) return showStatus('Choose an available delivery method.', true);
  if (paymentMethod === 'Sandbox Demo' && !validateDemoCard()) return;
  button.disabled = true;
  button.textContent = 'Placing your order…';
  $('#checkout-status').hidden = true;
  try {
    const result = await api('/api/account/orders', {
      method: 'POST',
      body: JSON.stringify({ addressId, shippingMethodId: method.shipping_method_id, paymentMethod, couponCode: state.couponCode })
    });
    if (result.order.checkoutUrl) { location.assign(result.order.checkoutUrl); return; }
    location.replace(`/order-confirmation.html?orderId=${encodeURIComponent(result.order.orderId)}`);
  } catch (error) {
    showStatus(error.message, true);
    button.disabled = false;
    button.innerHTML = 'Place order <span aria-hidden="true">→</span>';
  }
}

loadCheckout().catch((error) => showStatus(error.message || 'Checkout could not be loaded.', true));


