const $ = (selector, root = document) => root.querySelector(selector);
const state = { page: 1, pages: 1, loading: false };
const money = (value) => 'EGP ' + Number(value || 0).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const dateTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString('en-EG', { dateStyle: 'medium', timeStyle: 'short' });
};
function statusClass(status) { return `status-${String(status || '').toLowerCase().replace(/[^a-z]+/g, '-')}`; }
function showNotice(message, error = false) {
  const box = $('#orders-status');
  box.textContent = message;
  box.classList.toggle('error', error);
  box.hidden = !message;
}
async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin', cache: 'no-store', ...options,
    headers: { Accept: 'application/json', ...(options.headers || {}) }
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401) {
    location.replace(`/login.html?next=${encodeURIComponent('/my-orders')}`);
    throw new Error('Please sign in to view your orders.');
  }
  if (!response.ok) throw new Error(payload.error || 'Your request could not be completed.');
  return payload;
}
function renderTracking(status, history = []) {
  const stages = ['Pending', 'Processing', 'Shipped', 'Delivered'];
  const current = stages.indexOf(status);
  const events = Array.isArray(history) ? history : [];
  const latest = events[events.length - 1];
  const timeline = events.map((event) => `<li class="order-history-event"><span class="order-history-dot" aria-hidden="true"></span><div><strong>${escapeHtml(event.new_status)}</strong><small>${escapeHtml(dateTime(event.changed_at))} · ${escapeHtml(event.updated_by || 'PeakFit team')}</small></div></li>`).join('');
  if (status === 'Cancelled') return `<div class="order-tracking"><h3>Order tracking</h3><p class="order-cancelled-note">This order was cancelled. Contact customer support if you need help.</p>${timeline ? `<ol class="order-history-timeline">${timeline}</ol>` : ''}</div>`;
  return `<div class="order-tracking"><h3>Fulfilment progress</h3><div class="order-steps">${stages.map((stage, index) => `<div class="order-step ${current >= index ? 'is-complete' : ''} ${status === stage ? 'is-current' : ''}"><span>${stage}</span></div>`).join('')}</div>${timeline ? `<h4 class="order-history-title">Status updates</h4><ol class="order-history-timeline">${timeline}</ol>` : '<p class="order-date">Status history will appear when the store team updates your order.</p>'}<p class="order-date">${latest ? `Last updated ${escapeHtml(dateTime(latest.changed_at))}` : 'Status update time unavailable'}</p></div>`;
}
function renderOrderCard(order) {
  const id = Number(order.order_id);
  return `<article class="order-card" data-order-card="${id}">
    <div class="order-card-top"><div><h2 class="order-ref">Order PF-${String(id).padStart(6, '0')}</h2><p class="order-date">Placed ${escapeHtml(dateTime(order.order_date))}</p><p class="order-date">Status updated ${escapeHtml(dateTime(order.status_updated_at || order.order_date))}</p></div><span class="order-status-pill ${statusClass(order.order_status)}">${escapeHtml(order.order_status)}</span></div>
    <div class="order-card-summary">
      <div class="order-summary-item"><small>Total</small><strong>${money(order.total)}</strong></div>
      <div class="order-summary-item"><small>Items</small><strong>${Number(order.item_count || 0)}</strong></div>
      <div class="order-summary-item"><small>Payment</small><strong>${escapeHtml(order.payment_status || 'Unpaid')}</strong></div>
      <div class="order-summary-item"><small>Delivery</small><strong>${escapeHtml(order.shipping_method || '—')}</strong></div>
    </div>
    <div class="order-card-actions">
      <button class="pf-btn pf-btn--secondary" type="button" data-view-order="${id}">Track order & view details</button>
      <a class="pf-btn pf-btn--secondary" href="/invoice.html?orderId=${id}">Print invoice</a>
      ${order.can_cancel ? `<button class="pf-btn pf-btn--danger" type="button" data-cancel-order="${id}">Cancel order</button>` : ''}
    </div>
    <div class="order-detail-panel" data-order-detail hidden></div>
  </article>`;
}
async function loadOrders() {
  if (state.loading) return;
  state.loading = true;
  $('#orders-loading').hidden = false;
  $('#orders-list').hidden = true;
  $('#orders-empty').hidden = true;
  $('#orders-pagination').hidden = true;
  showNotice('');
  try {
    const payload = await api(`/api/account/orders?page=${state.page}&limit=10`);
    const orders = Array.isArray(payload.data) ? payload.data : [];
    state.pages = Number(payload.pagination?.pages || 1);
    $('#orders-loading').hidden = true;
    if (!orders.length && state.page === 1) {
      $('#orders-empty').hidden = false;
      return;
    }
    $('#orders-list').innerHTML = orders.map(renderOrderCard).join('');
    $('#orders-list').hidden = false;
    const pagination = $('#orders-pagination');
    pagination.hidden = state.pages <= 1;
    $('#orders-page-label').textContent = `Page ${state.page} of ${state.pages}`;
    $('#orders-previous').disabled = state.page <= 1;
    $('#orders-next').disabled = state.page >= state.pages;
  } catch (error) {
    $('#orders-loading').hidden = true;
    showNotice(error.message, true);
  } finally { state.loading = false; }
}
async function loadOrderDetails(orderId, card) {
  const panel = $('[data-order-detail]', card);
  const button = $('[data-view-order]', card);
  if (!panel || !button) return;
  if (!panel.hidden) { panel.hidden = true; button.textContent = 'Track order & view details'; return; }
  button.disabled = true;
  button.textContent = 'Loading…';
  try {
    const payload = await api(`/api/account/orders/${encodeURIComponent(orderId)}`);
    const order = payload.order;
    const items = Array.isArray(payload.items) ? payload.items : [];
    panel.innerHTML = `
      <div class="order-detail-grid">
        <section class="order-detail-box"><h3>Delivery details</h3>
          <p><strong>${escapeHtml(order.recipient_name)}</strong></p><p>${escapeHtml(order.shipping_phone)}</p>
          <p>${escapeHtml(order.street_address)}, ${escapeHtml(order.area)}, ${escapeHtml(order.city)} ${order.postal_code ? `· ${escapeHtml(order.postal_code)}` : ''}</p>
          <p><strong>${escapeHtml(order.shipping_method)}</strong> · ${escapeHtml(order.estimated_days || '')}</p>
        </section>
        <section class="order-detail-box"><h3>Payment summary</h3>
          <p>Method: <strong>${escapeHtml(order.payment_method || 'Not available')}</strong></p>
          <p>Status: <strong>${escapeHtml(order.payment_status || 'Unpaid')}</strong></p>
          <div class="order-totals"><div class="order-total-row"><span>Subtotal</span><strong>${money(order.subtotal)}</strong></div>
          <div class="order-total-row"><span>Discount</span><strong>− ${money(order.discount_amount)}</strong></div>
          <div class="order-total-row"><span>Tax</span><strong>${money(order.tax_amount)}</strong></div>
          <div class="order-total-row"><span>Shipping</span><strong>${money(order.shipping_fee)}</strong></div>
          <div class="order-total-row grand"><span>Total</span><strong>${money(order.total)}</strong></div></div>
        </section>
      </div>
      <section class="order-detail-box" style="margin-top:16px"><h3>Items in this order</h3>
        ${items.map((item) => `<div class="order-line"><div><strong>${escapeHtml(item.product_name)}</strong><small>${escapeHtml(item.variant_name_at_purchase || 'Standard')} · ${escapeHtml(item.variant_sku_at_purchase || '')} · Qty ${Number(item.quantity)}</small></div><strong>${money(item.line_total)}</strong></div>`).join('')}
      </section>
      ${renderTracking(order.order_status, payload.statusHistory || [])}
      <p class="order-date" style="margin-top:12px">Current status: <strong>${escapeHtml(order.order_status)}</strong>. Refresh this page to see the latest store update.</p>`;
    panel.hidden = false;
    button.textContent = 'Hide order details';
  } catch (error) {
    showNotice(error.message, true);
  } finally { button.disabled = false; }
}
$('#orders-list').addEventListener('click', async (event) => {
  const cancel = event.target.closest('[data-cancel-order]');
  if (cancel) {
    const orderId = Number(cancel.dataset.cancelOrder);
    if (!confirm(`Cancel order PF-${String(orderId).padStart(6, '0')}? The reserved stock will be restored.`)) return;
    cancel.disabled = true;
    try {
      await api(`/api/account/orders/${orderId}/cancel`, { method: 'POST' });
      showNotice('Order cancelled successfully. Inventory has been restored.');
      await loadOrders();
    } catch (error) {
      cancel.disabled = false;
      showNotice(error.message, true);
    }
    return;
  }
  const button = event.target.closest('[data-view-order]');
  if (!button) return;
  const card = event.target.closest('[data-order-card]');
  loadOrderDetails(Number(button.dataset.viewOrder), card);
});
$('#refresh-orders').addEventListener('click', () => loadOrders());
$('#orders-previous').addEventListener('click', () => { if (state.page > 1) { state.page -= 1; loadOrders(); } });
$('#orders-next').addEventListener('click', () => { if (state.page < state.pages) { state.page += 1; loadOrders(); } });
loadOrders();
