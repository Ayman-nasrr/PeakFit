const state = {
  page: 'dashboard',
  productPage: 1,
  orderPage: 1,
  orderFilters: { q: '', status: 'All', paymentStatus: 'All', dateFrom: '', dateTo: '' },
  productFilters: { q: '', categoryId: '', status: '', lowStock: false },
  categories: [],
  editingProductId: null,
  editingCategoryId: null,
  adminRole: '',
  permissions: []
};
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = (value) => 'EGP ' + Number(value || 0).toLocaleString('en-EG', { maximumFractionDigits: 2 });
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const ADMIN_PAGE_PERMISSIONS = { dashboard: 'dashboard.read', orders: 'orders.read', products: 'catalog.read', categories: 'catalog.read', stock: 'inventory.read' };
function hasPermission(permission) { return state.permissions.includes('*') || state.permissions.includes(permission); }
function canManageProductData() { return hasPermission('catalog.manage') && hasPermission('inventory.manage'); }
function adminCanViewPii() { return hasPermission('orders.pii.read'); }
function adminCanViewFinancials() { return hasPermission('orders.financial.read'); }

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: { Accept: 'application/json', ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) }
  });
  const payload = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) location.replace('/admin/login');
    throw new Error(payload.error || 'The request could not be completed.');
  }
  return payload;
}
function notify(message, type = 'success') {
  const box = $('#page-notice');
  box.textContent = message;
  box.className = `notice ${type}`;
  box.hidden = false;
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => { box.hidden = true; }, 5000);
}
function showError(selector, message) {
  const box = $(selector);
  box.textContent = message;
  box.hidden = false;
}
function clearError(selector) { const box = $(selector); if (box) { box.textContent = ''; box.hidden = true; } }
function showPage(page) {
  const required = ADMIN_PAGE_PERMISSIONS[page];
  if (!required || !hasPermission(required)) { notify('Your administrator role cannot access this section.', 'error'); return; }
  state.page = page;
  $$('.page-view').forEach((view) => { view.hidden = view.id !== `view-${page}`; });
  $$('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.page === page));
  $('#page-title').textContent = ({ dashboard: 'Dashboard', orders: 'Orders', products: 'Products', categories: 'Categories', stock: 'Stock management' })[page] || 'Dashboard';
  if (page === 'dashboard') loadDashboard();
  if (page === 'orders') loadOrders();
  if (page === 'products') loadProducts();
  if (page === 'categories') loadCategoriesPage();
  if (page === 'stock') loadStockPage();
}

async function loadDashboard() {
  const host = $('#view-dashboard');
  host.innerHTML = '<div class="empty-state">Loading dashboard…</div>';
  try {
    const result = await api('/api/admin/dashboard');
    const cards = [
      ['Total orders', result.cards.totalOrders, 'All recorded orders'],
      ['Revenue', money(result.cards.revenue), 'Successful payments only'],
      ['Customers', result.cards.customers, 'Active customer accounts'],
      ['Low-stock items', result.cards.lowStock, 'At or below stock threshold']
    ];
    host.innerHTML = `
      <div class="card-grid">${cards.map(([label, value, meta]) => `<article class="stat-card"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-meta">${meta}</div></article>`).join('')}</div>
      <section class="content-card"><div class="card-heading"><div><h2>Low-stock attention</h2><p>Products at or below their configured threshold</p></div><button class="button secondary small" data-go="stock">Adjust stock</button></div>
      ${result.lowStockProducts.length ? `<div class="table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Available</th><th>Alert at</th></tr></thead><tbody>${result.lowStockProducts.map((item) => `<tr><td><strong>${esc(item.product_name)}</strong></td><td>${esc(item.sku)}</td><td>${esc(item.category_name)}</td><td><span class="pill warning">${item.stock_quantity}</span></td><td>${item.low_stock_threshold}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state"><strong>Stock looks healthy</strong>No products are currently at or below their low-stock threshold.</div>'}
      </section>
      <section class="content-card"><div class="card-heading"><div><h2>Quick actions</h2><p>Common catalogue tasks</p></div></div><div class="toolbar">${hasPermission('orders.read') ? '<button class="button primary" data-go="orders">Manage orders</button>' : ''}${hasPermission('catalog.read') ? '<button class="button secondary" data-go="products">Manage products</button>' : ''}${hasPermission('catalog.read') ? '<button class="button secondary" data-go="categories">Manage categories</button>' : ''}${hasPermission('inventory.read') ? '<button class="button secondary" data-go="stock">Record stock adjustment</button>' : ''}</div></section>`;
  } catch (error) { host.innerHTML = `<div class="notice error">${esc(error.message)}</div>`; }
}

async function loadCategoryOptions() {
  const result = await api('/api/admin/categories');
  state.categories = result.categories || [];
  const productSelect = $('#product-category');
  if (productSelect) {
    const active = state.categories.filter((item) => item.is_active);
    productSelect.innerHTML = '<option value="">Select category</option>' + active.map((item) => `<option value="${item.category_id}">${esc(item.parent_name ? `${item.parent_name} / ${item.category_name}` : item.category_name)}</option>`).join('');
  }
  return state.categories;
}

async function loadProducts() {
  const host = $('#view-products');
  if (!host.dataset.ready) {
    host.dataset.ready = '1';
    host.innerHTML = `
      <section class="content-card"><div class="card-heading"><div><h2>Product catalogue</h2><p>Search, filter, edit variants and manage product images</p></div>${canManageProductData() ? '<button class="button primary" id="add-product">+ Add product</button>' : ''}</div>
      <div class="toolbar"><input id="product-search" type="search" placeholder="Search name, SKU or brand…"><select id="product-category-filter"><option value="">All categories</option></select><select id="product-status-filter"><option value="">All statuses</option><option>Active</option><option>Out of Stock</option><option>Discontinued</option></select><label class="check-inline"><input id="product-low-filter" type="checkbox"> Low stock only</label><button class="button secondary small" id="apply-product-filters">Apply</button></div>
      <div id="products-table"><div class="empty-state">Loading products…</div></div></section>`;
    $('#add-product')?.addEventListener('click', () => openProductDialog());
    $('#apply-product-filters').addEventListener('click', () => {
      state.productFilters = { q: $('#product-search').value.trim(), categoryId: $('#product-category-filter').value, status: $('#product-status-filter').value, lowStock: $('#product-low-filter').checked };
      state.productPage = 1; renderProductTable();
    });
    await loadCategoryOptions();
    $('#product-category-filter').innerHTML = '<option value="">All categories</option>' + state.categories.map((item) => `<option value="${item.category_id}">${esc(item.parent_name ? `${item.parent_name} / ${item.category_name}` : item.category_name)}</option>`).join('');
  }
  await renderProductTable();
}

async function renderProductTable() {
  const host = $('#products-table');
  host.innerHTML = '<div class="empty-state">Loading products…</div>';
  try {
    const params = new URLSearchParams({ page: state.productPage, limit: 10 });
    const f = state.productFilters;
    if (f.q) params.set('q', f.q);
    if (f.categoryId) params.set('categoryId', f.categoryId);
    if (f.status) params.set('status', f.status);
    if (f.lowStock) params.set('lowStock', '1');
    const result = await api(`/api/admin/products?${params}`);
    const rows = result.data || [];
    host.innerHTML = rows.length ? `
      <div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Variants</th><th>Actions</th></tr></thead><tbody>
      ${rows.map((item) => `<tr><td><div class="product-cell"><img class="product-thumb" src="${esc(item.main_image || '/assets/images/hero-athlete.svg')}" alt="" data-product-thumb><div><strong>${esc(item.product_name)}</strong><small>${esc(item.sku)} · ${esc(item.brand)}</small></div></div></td><td>${esc(item.category_name)}</td><td>${money(item.price)}</td><td><span class="pill ${Number(item.stock_quantity) <= Number(item.low_stock_threshold) ? 'warning' : 'success'}">${item.stock_quantity} units</span><small class="muted"> / alert ${item.low_stock_threshold}</small></td><td><span class="pill ${item.product_status === 'Active' ? 'success' : item.product_status === 'Out of Stock' ? 'warning' : 'danger'}">${esc(item.product_status)}</span></td><td>${item.variant_count}</td><td><div class="row-actions">${canManageProductData() ? `<button class="table-action" data-edit-product="${item.product_id}">Edit</button>` : ''}${hasPermission('catalog.manage') ? `<button class="table-action" data-delete-product="${item.product_id}">Archive</button>` : ''}</div></td></tr>`).join('')}
      </tbody></table></div>
      <div class="pager"><span>Page ${result.pagination.page} of ${Math.max(1, result.pagination.pages)} · ${result.pagination.total} products</span><div class="pager-actions"><button class="button secondary small" data-product-page="${Math.max(1, state.productPage - 1)}" ${state.productPage <= 1 ? 'disabled' : ''}>Previous</button><button class="button secondary small" data-product-page="${Math.min(result.pagination.pages || 1, state.productPage + 1)}" ${state.productPage >= result.pagination.pages ? 'disabled' : ''}>Next</button></div></div>`
      : '<div class="empty-state"><strong>No products found</strong>Try changing your search or filters.</div>';
    $$('#products-table img[data-product-thumb]').forEach((image) => image.addEventListener('error', () => { image.src = '/assets/images/hero-athlete.svg'; }, { once: true }));
  } catch (error) { host.innerHTML = `<div class="notice error">${esc(error.message)}</div>`; }
}

function variantRow(variant = {}) {
  const row = document.createElement('div');
  row.className = 'variant-row';
  if (variant.variant_id || variant.id) row.dataset.variantId = variant.variant_id || variant.id;
  row.innerHTML = `
    <label>Variant name<input data-field="name" required maxlength="80" value="${esc(variant.variant_name || variant.name || '')}" placeholder="e.g. Size M"></label>
    <label>Size<input data-field="size" maxlength="40" value="${esc(variant.size || '')}" placeholder="M"></label>
    <label>Color<input data-field="color" maxlength="40" value="${esc(variant.color || '')}" placeholder="Navy"></label>
    <label>Price (EGP)<input data-field="price" type="number" min="0" step="0.01" required value="${variant.price ?? ''}"></label>
    <label>Stock<input data-field="stock" type="number" min="0" step="1" required value="${variant.stock_quantity ?? variant.stock ?? 0}"></label>
    <button type="button" class="variant-remove" aria-label="Remove variant">×</button>`;
  row.querySelector('.variant-remove').addEventListener('click', () => row.remove());
  return row;
}
function collectVariants() {
  return $$('.variant-row', $('#variant-rows')).map((row) => ({
    variantId: row.dataset.variantId ? Number(row.dataset.variantId) : undefined,
    variantName: $('[data-field="name"]', row).value.trim(),
    size: $('[data-field="size"]', row).value.trim(),
    color: $('[data-field="color"]', row).value.trim(),
    price: $('[data-field="price"]', row).value,
    stockQuantity: $('[data-field="stock"]', row).value
  }));
}
function renderImages(images = []) {
  const host = $('#current-images');
  host.innerHTML = images.length ? images.map((item) => `<div class="image-tile"><img src="${esc(item.image_path)}" alt="${esc(item.alt_text)}"><div>${item.is_main ? '<span class="main-tag">MAIN IMAGE</span>' : ''}</div><div class="tile-actions">${item.is_main ? '' : `<button type="button" data-main-image="${item.image_id}">Set main</button>`}<button type="button" data-delete-image="${item.image_id}">Remove</button></div></div>`).join('') : '<p class="muted">No uploaded images yet. The storefront uses a fallback product image until you upload one.</p>';
}
async function openProductDialog(productId = null) {
  clearError('#product-error');
  const form = $('#product-form');
  form.reset();
  state.editingProductId = productId;
  form.dataset.productId = productId || '';
  $('#variant-rows').replaceChildren();
  $('#current-images').innerHTML = '';
  $('#product-image-section').hidden = !productId || !hasPermission('catalog.manage');
  $('#product-dialog-title').textContent = productId ? 'Edit product' : 'Add product';
  await loadCategoryOptions();
  if (productId) {
    const { product } = await api(`/api/admin/products/${productId}`);
    form.elements.productName.value = product.product_name;
    form.elements.sku.value = product.sku;
    form.elements.brand.value = product.brand;
    form.elements.categoryId.value = product.category_id;
    form.elements.lowStockThreshold.value = product.low_stock_threshold;
    form.elements.productStatus.value = product.product_status;
    form.elements.description.value = product.description || '';
    (product.variants || []).forEach((variant) => $('#variant-rows').append(variantRow(variant)));
    renderImages(product.images || []);
  } else {
    $('#variant-rows').append(variantRow({ variant_name: 'Standard', price: 0, stock_quantity: 0 }));
  }
  $('#product-dialog').showModal();
}

$('#add-variant').addEventListener('click', () => $('#variant-rows').append(variantRow({ price: 0, stock_quantity: 0 })));
$('#product-form').addEventListener('submit', async (event) => {
  event.preventDefault(); clearError('#product-error');
  const form = event.currentTarget;
  const variants = collectVariants();
  if (!variants.length) return showError('#product-error', 'Add at least one variant.');
  if (variants.some((item) => !item.variantName || item.price === '' || item.stockQuantity === '')) return showError('#product-error', 'Complete the name, price and stock for every variant.');
  const payload = {
    productName: form.elements.productName.value,
    sku: form.elements.sku.value,
    brand: form.elements.brand.value,
    categoryId: form.elements.categoryId.value,
    lowStockThreshold: form.elements.lowStockThreshold.value,
    productStatus: form.elements.productStatus.value,
    description: form.elements.description.value,
    variants
  };
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    let productId = form.dataset.productId;
    const result = await api(productId ? `/api/admin/products/${productId}` : '/api/admin/products', {
      method: productId ? 'PUT' : 'POST', body: JSON.stringify(payload)
    });
    productId = productId || result.productId;
    form.dataset.productId = productId;
    state.editingProductId = Number(productId);
    $('#product-image-section').hidden = false;
    $('#product-dialog-title').textContent = 'Edit product';
    const files = $('#product-images').files;
    if (files.length) await uploadProductImages(productId);
    const refreshed = await api(`/api/admin/products/${productId}`);
    renderImages(refreshed.product.images || []);
    notify(result.message || 'Product saved.');
    await renderProductTable();
    if (!files.length) $('#product-dialog').close();
  } catch (error) { showError('#product-error', error.message); }
  finally { submit.disabled = false; }
});

async function uploadProductImages(productId) {
  const files = $('#product-images').files;
  if (!files.length) throw new Error('Choose image files first.');
  const formData = new FormData();
  [...files].forEach((file) => formData.append('images', file));
  formData.append('setAsMain', String($('#set-images-main').checked));
  await api(`/api/admin/products/${productId}/images`, { method: 'POST', body: formData });
  $('#product-images').value = '';
  $('#set-images-main').checked = false;
}
$('#upload-images').addEventListener('click', async () => {
  clearError('#product-error');
  try {
    await uploadProductImages($('#product-form').dataset.productId);
    const { product } = await api(`/api/admin/products/${$('#product-form').dataset.productId}`);
    renderImages(product.images || []);
    notify('Product images uploaded.');
    await renderProductTable();
  } catch (error) { showError('#product-error', error.message); }
});
$('#current-images').addEventListener('click', async (event) => {
  const main = event.target.closest('[data-main-image]');
  const remove = event.target.closest('[data-delete-image]');
  const productId = $('#product-form').dataset.productId;
  try {
    if (main) await api(`/api/admin/products/${productId}/images/${main.dataset.mainImage}/main`, { method: 'PATCH', body: '{}' });
    if (remove) {
      if (!confirm('Remove this product image?')) return;
      await api(`/api/admin/products/${productId}/images/${remove.dataset.deleteImage}`, { method: 'DELETE' });
    }
    const { product } = await api(`/api/admin/products/${productId}`);
    renderImages(product.images || []);
    await renderProductTable();
  } catch (error) { showError('#product-error', error.message); }
});

$('#view-products').addEventListener('click', async (event) => {
  const edit = event.target.closest('[data-edit-product]');
  const archive = event.target.closest('[data-delete-product]');
  const pager = event.target.closest('[data-product-page]');
  if (pager) { state.productPage = Number(pager.dataset.productPage); return renderProductTable(); }
  if (edit) {
    try { await openProductDialog(Number(edit.dataset.editProduct)); }
    catch (error) { notify(error.message, 'error'); }
  }
  if (archive) {
    if (!confirm('Archive this product? It will disappear from the storefront, but its order history will be preserved.')) return;
    try { const result = await api(`/api/admin/products/${archive.dataset.deleteProduct}`, { method: 'DELETE' }); notify(result.message); await renderProductTable(); }
    catch (error) { notify(error.message, 'error'); }
  }
});

const orderStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const nextOrderStatuses = {
  Pending: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: []
};
function statusPill(status) {
  const tone = ['Delivered', 'Paid'].includes(status) ? 'success'
    : ['Cancelled', 'Failed', 'Refunded'].includes(status) ? 'danger'
      : ['Pending', 'Unpaid'].includes(status) ? 'warning' : '';
  return `<span class="pill ${tone}">${esc(status || 'Unpaid')}</span>`;
}
function displayDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? esc(value) : date.toLocaleString();
}
async function loadOrders() {
  const host = $('#view-orders');
  const filters = state.orderFilters;
  host.innerHTML = `
    <section class="content-card">
      <div class="card-heading"><div><h2>Order management</h2><p>Review customer orders, fulfillment status and payment records.</p></div><button class="button secondary small" id="refresh-orders" type="button">Refresh</button></div>
      <form id="order-filter-form" class="toolbar orders-toolbar">
        <input id="order-search" type="search" value="${esc(filters.q)}" placeholder="${adminCanViewPii() ? 'Order number, customer or email…' : 'Order number…'}" aria-label="Search orders">
        <select id="order-status-filter" aria-label="Order status"><option value="All">All order statuses</option>${orderStatuses.map((status) => `<option value="${status}" ${filters.status === status ? 'selected' : ''}>${status}</option>`).join('')}</select>
        ${adminCanViewFinancials() ? `<select id="payment-status-filter" aria-label="Payment status"><option value="All">All payment statuses</option>${['Pending', 'Paid', 'Failed', 'Refunded', 'Unpaid'].map((status) => `<option value="${status}" ${filters.paymentStatus === status ? 'selected' : ''}>${status}</option>`).join('')}</select>` : ''}
        <label class="orders-date-filter">From <input id="order-date-from" type="date" value="${esc(filters.dateFrom)}"></label>
        <label class="orders-date-filter">To <input id="order-date-to" type="date" value="${esc(filters.dateTo)}"></label>
        <button class="button primary small" type="submit">Apply filters</button>
        <button class="button secondary small" id="clear-order-filters" type="button">Clear</button>
      </form>
      <div id="orders-results"><div class="empty-state">Loading orders…</div></div>
    </section>
    <p class="orders-help">Order status changes follow the allowed workflow. Payment records are shown for review and are not modified from this screen. Cancelling an order does not automatically restock items.</p>`;

  $('#order-filter-form').addEventListener('submit', (event) => {
    event.preventDefault();
    state.orderFilters = {
      q: $('#order-search').value.trim(),
      status: $('#order-status-filter').value,
      paymentStatus: $('#payment-status-filter')?.value || 'All',
      dateFrom: $('#order-date-from').value,
      dateTo: $('#order-date-to').value
    };
    state.orderPage = 1;
    renderOrderTable();
  });
  $('#clear-order-filters').addEventListener('click', () => {
    state.orderFilters = { q: '', status: 'All', paymentStatus: 'All', dateFrom: '', dateTo: '' };
    state.orderPage = 1;
    loadOrders();
  });
  $('#refresh-orders').addEventListener('click', () => renderOrderTable());
  await renderOrderTable();
}

async function renderOrderTable() {
  const host = $('#orders-results');
  if (!host) return;
  host.innerHTML = '<div class="empty-state">Loading orders…</div>';
  try {
    const query = new URLSearchParams({ page: String(state.orderPage), limit: '10', ...state.orderFilters });
    const result = await api(`/api/admin/orders?${query.toString()}`);
    const rows = result.data || [];
    const pagination = result.pagination || { page: 1, pages: 1, total: rows.length };
    host.innerHTML = rows.length ? `
      <div class="table-wrap"><table class="orders-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Order status</th><th>Payment</th><th>Total</th><th>Actions</th></tr></thead><tbody>
      ${rows.map((order) => `<tr>
        <td><strong>#${order.order_id}</strong><small class="muted">${esc(order.shipping_method || '')}</small></td>
        <td><strong>${esc(order.customer_name)}</strong><small class="muted">${esc(order.customer_email)}</small></td>
        <td>${displayDate(order.order_date)}</td>
        <td>${Number(order.item_quantity || 0)} <small class="muted">(${Number(order.line_count || 0)} lines)</small></td>
        <td>${statusPill(order.order_status)}</td>
        <td>${statusPill(order.payment_status)}<small class="muted payment-method">${esc(order.payment_method || 'No payment record')}</small></td>
        <td><strong>${order.total_amount === null || order.total_amount === undefined ? 'Restricted' : money(order.total_amount)}</strong></td>
        <td><button class="table-action" type="button" data-view-order="${order.order_id}">View details</button></td>
      </tr>`).join('')}
      </tbody></table></div>
      <div class="pager"><span>${pagination.total} orders · Page ${pagination.page} of ${Math.max(1, pagination.pages)}</span><div class="pager-actions"><button class="button secondary small" type="button" data-order-page="${Math.max(1, pagination.page - 1)}" ${pagination.page <= 1 ? 'disabled' : ''}>Previous</button><button class="button secondary small" type="button" data-order-page="${Math.min(pagination.pages, pagination.page + 1)}" ${pagination.page >= pagination.pages ? 'disabled' : ''}>Next</button></div></div>`
      : '<div class="empty-state"><strong>No orders found</strong>Try changing or clearing the current filters.</div>';
  } catch (error) {
    host.innerHTML = `<div class="notice error">${esc(error.message)}</div>`;
  }
}

async function openOrderDialog(orderId) {
  const dialog = $('#order-dialog');
  const content = $('#order-detail-content');
  $('#order-dialog-title').textContent = `Order #${orderId}`;
  content.innerHTML = '<div class="empty-state">Loading order details…</div>';
  if (!dialog.open) dialog.showModal();
  try {
    const result = await api(`/api/admin/orders/${orderId}`);
    const order = result.order;
    const transitions = result.allowed_next_statuses || [];
    const statusControl = hasPermission('orders.manage') && transitions.length ? `
      <div class="order-status-editor"><label for="order-status-select">Update order status</label>
        <select id="order-status-select">${transitions.map((status) => `<option value="${status}">${status}</option>`).join('')}</select>
        <button class="button primary small" type="button" data-save-order-status="${order.order_id}">Save status</button>
      </div>` : hasPermission('orders.manage')
      ? '<p class="muted order-terminal-note">This order is in a final status and cannot be moved further.</p>'
      : '<p class="muted order-terminal-note">Your administrator role can view this order but cannot change its status.</p>';

    content.innerHTML = `
      <div class="order-detail-grid">
        <section class="order-detail-card"><h3>Customer</h3><p><strong>${esc(order.customer_name || 'Restricted by role')}</strong></p><p>${esc(order.customer_email || (adminCanViewPii() ? '—' : 'Customer details restricted'))}</p><p>${esc(order.customer_phone || (adminCanViewPii() ? 'No phone on profile' : 'Restricted'))}</p></section>
        <section class="order-detail-card"><h3>Order information</h3><p>Placed: <strong>${displayDate(order.order_date)}</strong></p><p>Status: ${statusPill(order.order_status)}</p><p>Shipping: <strong>${esc(order.shipping_method)}</strong></p><p class="muted">${esc(order.estimated_days || '')}</p></section>
        <section class="order-detail-card order-address-card"><h3>Shipping address</h3><p><strong>${esc(order.recipient_name || 'Restricted by role')}</strong> · ${esc(order.shipping_phone || 'Restricted')}</p><p>${esc(order.street_address || 'Shipping address restricted')}${order.area ? `, ${esc(order.area)}` : ''}${order.city ? `, ${esc(order.city)}` : ''}</p><p>${esc(order.postal_code || '')}</p></section>
      </div>
      <section class="order-detail-section"><h3>Items</h3>
        <div class="table-wrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>
        ${(result.items || []).map((item) => `<tr><td><strong>${esc(item.product_name)}</strong></td><td>${esc(item.sku)}</td><td>${item.quantity}</td><td>${item.unit_price_at_purchase == null ? 'Restricted' : money(item.unit_price_at_purchase)}</td><td>${item.line_total == null ? 'Restricted' : money(item.line_total)}</td></tr>`).join('')}
        </tbody></table></div>
      </section>
      <div class="order-detail-bottom">
        <section class="order-detail-section"><h3>Payment history</h3>
          ${(result.payments || []).length ? `<div class="table-wrap"><table><thead><tr><th>Method</th><th>Status</th><th>Amount</th><th>Reference</th></tr></thead><tbody>${result.payments.map((payment) => `<tr><td>${esc(payment.payment_method)}</td><td>${statusPill(payment.payment_status)}</td><td>${money(payment.amount)}</td><td>${esc(payment.transaction_ref || '—')}</td></tr>`).join('')}</tbody></table></div>` : (adminCanViewFinancials() ? '<p class="muted">No payment record for this order.</p>' : '<p class="muted">Payment details are restricted to Finance and authorized order roles.</p>')}
          <p class="orders-help">Payment history is read-only here. Verify gateway or collection records before changing payment records in a finance workflow.</p>
        </section>
        <section class="order-total-card"><h3>Order total</h3><p><span>Items subtotal</span><strong>${order.subtotal == null ? 'Restricted' : money(order.subtotal)}</strong></p><p><span>Shipping</span><strong>${order.shipping_fee == null ? 'Restricted' : money(order.shipping_fee)}</strong></p><p class="grand-total"><span>Total</span><strong>${order.total_amount == null ? 'Restricted' : money(order.total_amount)}</strong></p></section>
      </div>
      <section class="order-status-section"><div><h3>Fulfillment status</h3><p class="muted">Allowed next steps: ${transitions.length ? transitions.join(' / ') : 'None'}</p></div>${statusControl}</section>
      <section class="order-detail-section"><h3>Status history</h3>${(result.status_history || []).length ? `<ol class="admin-order-history">${result.status_history.map((entry) => `<li><strong>${esc(entry.new_status)}</strong><span>${displayDate(entry.changed_at)}</span><small>${esc(entry.admin_name || entry.change_source)}</small></li>`).join('')}</ol>` : '<p class="muted">No status events are recorded yet.</p>'}</section>`;
  } catch (error) {
    content.innerHTML = `<div class="notice error">${esc(error.message)}</div>`;
  }
}

$('#view-orders').addEventListener('click', async (event) => {
  const view = event.target.closest('[data-view-order]');
  const pager = event.target.closest('[data-order-page]');
  if (pager && !pager.disabled) {
    state.orderPage = Number(pager.dataset.orderPage);
    await renderOrderTable();
  }
  if (view) {
    try { await openOrderDialog(Number(view.dataset.viewOrder)); }
    catch (error) { notify(error.message, 'error'); }
  }
});

$('#order-dialog').addEventListener('click', async (event) => {
  const save = event.target.closest('[data-save-order-status]');
  if (!save) return;
  const orderId = Number(save.dataset.saveOrderStatus);
  const status = $('#order-status-select')?.value;
  if (!status) return;
  save.disabled = true;
  try {
    const result = await api(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH', body: JSON.stringify({ status })
    });
    notify(result.message);
    await renderOrderTable();
    await openOrderDialog(orderId);
  } catch (error) {
    notify(error.message, 'error');
  } finally {
    save.disabled = false;
  }
});

async function loadCategoriesPage() {
  const host = $('#view-categories');
  host.innerHTML = '<div class="empty-state">Loading categories…</div>';
  try {
    await loadCategoryOptions();
    const categories = state.categories;
    host.innerHTML = `
      <div class="category-layout"><section class="content-card"><div class="card-heading"><div><h2>Categories and sub-categories</h2><p>Categories with assigned products cannot be deleted.</p></div>${hasPermission('catalog.manage') ? '<button class="button primary" id="add-category">+ Add category</button>' : ''}</div>
      <div class="table-wrap"><table><thead><tr><th>Category</th><th>Parent</th><th>Products</th><th>Sub-categories</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      ${categories.map((item) => `<tr><td><strong>${esc(item.category_name)}</strong><small class="muted">${esc(item.description || '')}</small></td><td>${esc(item.parent_name || 'Main category')}</td><td>${item.product_count}</td><td>${item.subcategory_count}</td><td><span class="pill ${item.is_active ? 'success' : 'danger'}">${item.is_active ? 'Active' : 'Inactive'}</span></td><td><div class="row-actions">${hasPermission('catalog.manage') ? `<button class="table-action" data-edit-category="${item.category_id}">Edit</button><button class="table-action" data-delete-category="${item.category_id}">Delete</button>` : ''}</div></td></tr>`).join('')}
      </tbody></table></div></section>
      <section class="content-card"><div class="card-heading"><div><h2>Category rules</h2><p>Server-enforced relationships</p></div></div><div class="inline-form"><p class="muted">• Use a parent category to create sub-categories.</p><p class="muted">• A category with products cannot be deleted.</p><p class="muted">• A parent category with sub-categories must be reorganized first.</p><p class="muted">• Category names must be unique.</p></div></section></div>`;
    $('#add-category')?.addEventListener('click', () => openCategoryDialog());
  } catch (error) { host.innerHTML = `<div class="notice error">${esc(error.message)}</div>`; }
}
async function openCategoryDialog(categoryId = null) {
  clearError('#category-error');
  const form = $('#category-form'); form.reset();
  state.editingCategoryId = categoryId;
  form.dataset.categoryId = categoryId || '';
  $('#category-dialog-title').textContent = categoryId ? 'Edit category' : 'Add category';
  await loadCategoryOptions();
  $('#parent-category').innerHTML = '<option value="">Main category</option>' + state.categories.filter((item) => item.is_active && item.category_id !== categoryId).map((item) => `<option value="${item.category_id}">${esc(item.parent_name ? `${item.parent_name} / ${item.category_name}` : item.category_name)}</option>`).join('');
  if (categoryId) {
    const item = state.categories.find((row) => Number(row.category_id) === Number(categoryId));
    if (item) {
      form.elements.categoryName.value = item.category_name;
      form.elements.description.value = item.description || '';
      form.elements.parentCategoryId.value = item.parent_category_id || '';
    }
  }
  $('#category-dialog').showModal();
}
$('#category-form').addEventListener('submit', async (event) => {
  event.preventDefault(); clearError('#category-error');
  const form = event.currentTarget;
  const payload = { categoryName: form.elements.categoryName.value, description: form.elements.description.value, parentCategoryId: form.elements.parentCategoryId.value || null };
  try {
    const id = form.dataset.categoryId;
    const result = await api(id ? `/api/admin/categories/${id}` : '/api/admin/categories', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    $('#category-dialog').close(); notify(result.message); await loadCategoriesPage();
  } catch (error) { showError('#category-error', error.message); }
});
$('#view-categories').addEventListener('click', async (event) => {
  const edit = event.target.closest('[data-edit-category]');
  const remove = event.target.closest('[data-delete-category]');
  if (edit) { try { await openCategoryDialog(Number(edit.dataset.editCategory)); } catch (error) { notify(error.message, 'error'); } }
  if (remove) {
    if (!confirm('Delete this category?')) return;
    try { const result = await api(`/api/admin/categories/${remove.dataset.deleteCategory}`, { method: 'DELETE' }); notify(result.message); await loadCategoriesPage(); }
    catch (error) { notify(error.message, 'error'); }
  }
});

async function loadStockPage() {
  const host = $('#view-stock');
  host.innerHTML = '<div class="empty-state">Loading stock tools…</div>';
  try {
    const [productResult, movementResult] = await Promise.all([
      api('/api/admin/products?page=1&limit=50&sort=name'),
      api('/api/admin/stock-movements?page=1&limit=10')
    ]);
    const products = productResult.data || [];
    host.innerHTML = `
      <section class="content-card"><div class="card-heading"><div><h2>Manual stock adjustment</h2><p>Every adjustment requires a reason and creates an audit movement.</p></div></div>
      <form id="stock-adjust-form" class="stock-form"><label>Product<select id="stock-product" required><option value="">Choose product</option>${products.map((item) => `<option value="${item.product_id}">${esc(item.product_name)} · ${esc(item.sku)}</option>`).join('')}</select></label><label>Variant<select id="stock-variant" required disabled><option value="">Choose variant</option></select></label><label>Quantity change<input id="stock-delta" type="number" step="1" min="-1000000" max="1000000" placeholder="e.g. 5 or -2" required></label><label>Reason<input id="stock-reason" type="text" minlength="4" maxlength="255" placeholder="e.g. Received supplier delivery" required></label><button class="button primary" type="submit">Save adjustment</button></form></section>
      <section class="content-card"><div class="card-heading"><div><h2>Stock movement history</h2><p>Latest recorded inventory changes</p></div></div><div id="movement-table">${movementTable(movementResult)}</div></section>`;
    $('#stock-product')?.addEventListener('change', loadStockVariants);
    $('#stock-adjust-form')?.addEventListener('submit', submitStockAdjustment);
  } catch (error) { host.innerHTML = `<div class="notice error">${esc(error.message)}</div>`; }
}
function movementTable(result) {
  const rows = result.data || [];
  if (!rows.length) return '<div class="empty-state"><strong>No stock adjustments yet</strong>New stock movements will appear here.</div>';
  return `<div class="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Variant</th><th>Change</th><th>Before → After</th><th>Reason</th><th>Admin</th></tr></thead><tbody>${rows.map((item) => `<tr><td>${new Date(item.created_at).toLocaleString()}</td><td><strong>${esc(item.product_name)}</strong><small class="muted">${esc(item.sku)}</small></td><td>${esc(item.variant_name || 'Variant removed')}</td><td><span class="pill ${item.quantity_change >= 0 ? 'success' : 'danger'}">${item.quantity_change > 0 ? '+' : ''}${item.quantity_change}</span></td><td>${item.previous_stock} → ${item.new_stock}</td><td>${esc(item.reason)}</td><td>${esc(item.admin_name || 'System')}</td></tr>`).join('')}</tbody></table></div><div class="pager"><span>${result.pagination.total} stock movements</span><span>Page ${result.pagination.page} of ${Math.max(1, result.pagination.pages)}</span></div>`;
}
async function loadStockVariants() {
  const productId = $('#stock-product').value;
  const select = $('#stock-variant');
  select.disabled = true;
  select.innerHTML = '<option value="">Loading variants…</option>';
  if (!productId) { select.innerHTML = '<option value="">Choose variant</option>'; return; }
  try {
    const { product } = await api(`/api/admin/products/${productId}`);
    select.innerHTML = '<option value="">Choose variant</option>' + product.variants.filter((item) => item.is_active).map((item) => `<option value="${item.variant_id}">${esc(item.variant_name)} · ${item.stock_quantity} in stock</option>`).join('');
    select.disabled = false;
  } catch (error) { select.innerHTML = '<option value="">Could not load variants</option>'; notify(error.message, 'error'); }
}
async function submitStockAdjustment(event) {
  event.preventDefault();
  const productId = $('#stock-product').value;
  const variantId = $('#stock-variant').value;
  const quantityChange = Number($('#stock-delta').value);
  const reason = $('#stock-reason').value.trim();
  if (!productId || !variantId || !Number.isInteger(quantityChange) || quantityChange === 0 || reason.length < 4) {
    notify('Select a product and variant, enter a non-zero whole-number change and provide a reason.', 'error'); return;
  }
  try {
    const result = await api(`/api/admin/products/${productId}/stock-adjustments`, { method: 'POST', body: JSON.stringify({ variantId, quantityChange, reason }) });
    notify(result.message); await loadStockPage();
  } catch (error) { notify(error.message, 'error'); }
}

$$('[data-close-dialog]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
$$('.nav-item').forEach((button) => button.addEventListener('click', () => showPage(button.dataset.page)));
document.body.addEventListener('click', (event) => {
  const go = event.target.closest('[data-go]');
  if (go) showPage(go.dataset.go);
});
$('#logout-button').addEventListener('click', async () => {
  try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); }
  finally { location.replace('/admin/login'); }
});

async function initializeAdminWorkspace() {
  try {
    const { user } = await api('/api/auth/me');
    if (user?.role !== 'Admin') return location.replace('/admin/login');
    state.adminRole = user.adminRole || 'Admin';
    const full = ['Admin', 'Super Administrator'].includes(state.adminRole);
    const rolePermissionMap = {
      'Catalog Manager': ['catalog.read', 'catalog.manage'],
      'Content Manager': ['catalog.read', 'catalog.manage'],
      'Marketing Manager': ['catalog.read'],
      'Inventory Manager': ['catalog.read', 'inventory.read', 'inventory.manage'],
      'Order Manager': ['dashboard.read', 'orders.read', 'orders.manage', 'orders.pii.read', 'orders.financial.read'],
      'Fulfillment Manager': ['orders.read', 'orders.manage', 'orders.pii.read'],
      'Customer Support': ['orders.read', 'orders.pii.read'],
      'Finance Manager': ['dashboard.read', 'orders.read', 'orders.financial.read'],
      'Security Auditor': ['orders.read', 'catalog.read', 'inventory.read']
    };
    state.permissions = full ? ['*'] : (rolePermissionMap[state.adminRole] || []);
    $('#admin-user').textContent = `${user.name} · ${state.adminRole}`;
    $$('.nav-item').forEach((button) => {
      const required = ADMIN_PAGE_PERMISSIONS[button.dataset.page];
      button.hidden = !required || !hasPermission(required);
    });
    const firstAllowed = ['dashboard', 'orders', 'products', 'categories', 'stock']
      .find((page) => hasPermission(ADMIN_PAGE_PERMISSIONS[page]));
    if (!firstAllowed) {
      $('#page-title').textContent = 'No workspace access';
      $('#view-dashboard').innerHTML = '<div class="notice error">Your assigned administrator role has no enabled workspace permissions. Contact a Super Administrator.</div>';
      return;
    }
    showPage(firstAllowed);
  } catch { location.replace('/admin/login'); }
}
initializeAdminWorkspace();

