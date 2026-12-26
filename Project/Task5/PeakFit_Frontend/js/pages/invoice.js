const $ = (selector, root = document) => root.querySelector(selector);
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function money(value) {
  return `EGP ${Number(value || 0).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function dateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-EG', { dateStyle: 'medium', timeStyle: 'short' });
}
async function loadInvoice() {
  const orderId = Number(new URLSearchParams(location.search).get('orderId'));
  if (!Number.isSafeInteger(orderId) || orderId < 1) throw new Error('A valid order reference is required.');
  const response = await fetch(`/api/account/orders/${orderId}`, { credentials: 'same-origin', headers: { Accept: 'application/json' }, cache: 'no-store' });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) {
    location.replace(`/login.html?next=${encodeURIComponent(location.pathname + location.search)}`);
    return;
  }
  if (!response.ok) throw new Error(payload.error || 'The invoice could not be loaded.');
  const { order, items } = payload;
  $('#invoice-number').textContent = `PF-${String(order.order_id).padStart(6, '0')}`;
  $('#invoice-date').textContent = dateTime(order.order_date);
  $('#invoice-recipient').textContent = order.recipient_name || '';
  $('#invoice-address').textContent = [order.street_address, order.area, order.city, order.postal_code].filter(Boolean).join(', ');
  $('#invoice-phone').textContent = order.shipping_phone || '';
  $('#invoice-order-status').textContent = order.order_status;
  $('#invoice-shipping-method').textContent = `${order.shipping_method || ''} (${order.estimated_days || ''})`;
  $('#invoice-payment-method').textContent = order.payment_method || '—';
  $('#invoice-payment-status').textContent = order.payment_status || '—';
  $('#invoice-lines').replaceChildren();
  items.forEach((item) => {
    const row = document.createElement('tr');
    [item.product_name, `${item.variant_name_at_purchase || 'Standard'} / ${item.variant_sku_at_purchase || ''}`, String(item.quantity), money(item.unit_price_at_purchase), money(item.line_total)].forEach((value) => {
      const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
    });
    $('#invoice-lines').append(row);
  });
  $('#invoice-subtotal').textContent = money(order.subtotal);
  $('#invoice-coupon').textContent = order.coupon_code || '—';
  $('#invoice-discount').textContent = `− ${money(order.discount_amount)}`;
  $('#invoice-tax').textContent = `${money(order.tax_amount)} (${(Number(order.tax_rate || 0) * 100).toFixed(2)}%)`;
  $('#invoice-shipping').textContent = money(order.shipping_fee);
  $('#invoice-total').textContent = money(order.total);
  $('#invoice-loading').hidden = true;
  $('#invoice-document').hidden = false;
  $('#print-invoice').disabled = false;
}
$('#print-invoice').addEventListener('click', () => window.print());
loadInvoice().catch((error) => {
  $('#invoice-loading').hidden = true;
  $('#invoice-error').textContent = error.message;
  $('#invoice-error').hidden = false;
});
