const $ = (selector, root = document) => root.querySelector(selector);
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function money(value) {
  return 'EGP ' + Number(value || 0).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function dateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Recently placed' : date.toLocaleString('en-EG', { dateStyle: 'medium', timeStyle: 'short' });
}
async function loadOrder() {
  const params = new URLSearchParams(location.search);
  const orderId = Number(params.get('orderId'));
  if (!Number.isSafeInteger(orderId) || orderId < 1) throw new Error('The order reference is missing or invalid.');
  const response = await fetch(`/api/account/orders/${orderId}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) {
    location.replace(`/login.html?next=${encodeURIComponent(location.pathname + location.search)}`);
    return;
  }
  if (!response.ok) throw new Error(payload.error || 'Your order details could not be loaded.');

  const order = payload.order;
  const items = Array.isArray(payload.items) ? payload.items : [];
  $('#confirmation-order-id').textContent = `PF-${String(order.order_id).padStart(6, '0')}`;
  $('#confirmation-invoice-link').href = `/invoice.html?orderId=${encodeURIComponent(order.order_id)}`;
  $('#confirmation-intro').textContent = `Your order was placed on ${dateTime(order.order_date)}. A confirmation has been saved to your account.`;
  $('#confirmation-items').innerHTML = items.map((item) => `
    <div class="confirmation-item"><div><strong>${escapeHtml(item.product_name)}</strong><small>${escapeHtml(item.variant_name_at_purchase)} · ${escapeHtml(item.variant_sku_at_purchase)} · Qty ${Number(item.quantity)}</small></div><b>${money(item.line_total)}</b></div>`).join('');
  $('#confirmation-address').innerHTML = `
    <p><strong>${escapeHtml(order.recipient_name)}</strong></p>
    <p>${escapeHtml(order.shipping_phone)}</p>
    <p>${escapeHtml(order.street_address)}, ${escapeHtml(order.area)}, ${escapeHtml(order.city)}</p>
    <p><strong>${escapeHtml(order.shipping_method)}</strong><br><span class="checkout-muted">Estimated delivery: ${escapeHtml(order.estimated_days)}</span></p>`;
  $('#confirmation-payment').innerHTML = `
    <div class="confirmation-data-row"><span>Subtotal</span><strong>${money(order.subtotal)}</strong></div>
    <div class="confirmation-data-row"><span>Coupon ${order.coupon_code ? `(${escapeHtml(order.coupon_code)})` : ''}</span><strong>− ${money(order.discount_amount)}</strong></div>
    <div class="confirmation-data-row"><span>Tax (${(Number(order.tax_rate || 0) * 100).toFixed(2)}%)</span><strong>${money(order.tax_amount)}</strong></div>
    <div class="confirmation-data-row"><span>Shipping</span><strong>${money(order.shipping_fee)}</strong></div>
    <div class="confirmation-data-row confirmation-grand-total"><span>Total</span><strong>${money(order.total)}</strong></div>
    <div class="confirmation-data-row"><span>Payment method</span><strong>${escapeHtml(order.payment_method)}</strong></div>
    <div class="confirmation-data-row"><span>Payment status</span><strong>${escapeHtml(order.payment_status)}</strong></div>
    <div class="confirmation-data-row"><span>Order status</span><strong>${escapeHtml(order.order_status)}</strong></div>`;
  $('#confirmation-payment-note').textContent = order.payment_method === 'Cash on Delivery'
    ? 'Cash on Delivery was selected. Payment stays pending until it is collected.'
    : order.payment_method === 'Sandbox Demo'
      ? 'This is a simulated Visa demo payment. No card details were entered or saved, and no real money was charged.'
    : order.payment_status === 'Paid'
      ? 'Paymob test payment was confirmed by a verified server callback. No real money was charged.'
      : order.payment_status === 'Failed'
        ? 'Paymob could not complete this test payment. The order is unpaid; cancel it from My Orders before trying again.'
        : 'Paymob test payment is awaiting its verified server callback. The browser redirect does not confirm payment.';$('#confirmation-loading').hidden = true;
  $('#confirmation-content').hidden = false;
}
loadOrder().catch((error) => {
  $('#confirmation-loading').hidden = true;
  const box = $('#confirmation-error');
  box.textContent = error.message;
  box.hidden = false;
});



