const $ = (selector, root = document) => root.querySelector(selector);
const statusBox = $('#account-status');
async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin', ...options,
    headers: { Accept: 'application/json', ...(options.headers || {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) location.replace('/login.html?next=%2Faccount');
    throw new Error(data.error || 'Request failed.');
  }
  return data;
}
function notify(message, error = false) {
  statusBox.textContent = message;
  statusBox.classList.toggle('error', error);
  statusBox.hidden = false;
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => { statusBox.hidden = true; }, 5000);
}
function value(form, name) { return form.elements.namedItem(name).value.trim(); }

async function loadProfile() {
  const { profile } = await api('/api/account/profile');
  const form = $('#profile-form');
  form.elements.fullName.value = profile.full_name;
  form.elements.email.value = profile.email;
  form.elements.phone.value = profile.phone || '';
}
$('#profile-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const result = await api('/api/account/profile', { method: 'PATCH', body: JSON.stringify({ fullName: value(form, 'fullName'), email: value(form, 'email'), phone: value(form, 'phone') }) });
    notify(result.message);
  } catch (error) { notify(error.message, true); }
});
$('#password-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const newPassword = form.elements.newPassword.value;
  if (newPassword !== form.elements.confirmPassword.value) return notify('The new passwords do not match.', true);
  try {
    const result = await api('/api/account/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: form.elements.currentPassword.value, newPassword }) });
    form.reset(); notify(result.message); window.setTimeout(() => location.replace('/login.html'), 1000);
  } catch (error) { notify(error.message, true); }
});

function renderAddresses(addresses) {
  const host = $('#address-list');
  if (!addresses.length) { host.innerHTML = '<p class="muted">You have not saved a delivery address yet.</p>'; return; }
  host.innerHTML = addresses.map((item) => `
    <article class="address-item ${item.is_default ? 'is-default' : ''}">
      ${item.is_default ? '<span class="default-label">DEFAULT ADDRESS</span>' : ''}
      <h3>${escapeHtml(item.recipient_name)}</h3><p>${escapeHtml(item.phone)}</p>
      <p>${escapeHtml(item.street_address)}, ${escapeHtml(item.area)}, ${escapeHtml(item.city)}</p>
      ${item.postal_code ? `<p>Postal code: ${escapeHtml(item.postal_code)}</p>` : ''}
      <div class="address-actions"><button type="button" data-edit-address="${item.address_id}">Edit</button>${item.is_default ? '' : `<button type="button" data-default-address="${item.address_id}">Set default</button>`}<button type="button" class="delete" data-delete-address="${item.address_id}">Delete</button></div>
    </article>`).join('');
}
function escapeHtml(value) { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
async function loadAddresses() {
  const { addresses } = await api('/api/account/addresses');
  renderAddresses(addresses);
}
function openAddressForm(address = null) {
  const form = $('#address-form');
  form.reset();
  form.elements.addressId.value = address?.address_id || '';
  $('#address-form-title').textContent = address ? 'Edit delivery address' : 'Add a delivery address';
  if (address) {
    for (const [name, key] of Object.entries({ recipientName: 'recipient_name', phone: 'phone', city: 'city', area: 'area', streetAddress: 'street_address', postalCode: 'postal_code' })) form.elements[name].value = address[key] || '';
    form.elements.isDefault.checked = Boolean(address.is_default);
  }
  form.hidden = false;
  form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('#add-address').addEventListener('click', () => openAddressForm());
$('#cancel-address').addEventListener('click', () => { $('#address-form').hidden = true; });
$('#address-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const id = form.elements.addressId.value;
  const payload = {
    recipientName: value(form, 'recipientName'), phone: value(form, 'phone'), city: value(form, 'city'),
    area: value(form, 'area'), streetAddress: value(form, 'streetAddress'), postalCode: value(form, 'postalCode'),
    isDefault: form.elements.isDefault.checked
  };
  try {
    const result = await api(id ? `/api/account/addresses/${id}` : '/api/account/addresses', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
    form.hidden = true; await loadAddresses(); notify(result.message);
  } catch (error) { notify(error.message, true); }
});
$('#address-list').addEventListener('click', async (event) => {
  const edit = event.target.closest('[data-edit-address]');
  const makeDefault = event.target.closest('[data-default-address]');
  const remove = event.target.closest('[data-delete-address]');
  try {
    if (edit) {
      const { addresses } = await api('/api/account/addresses');
      const address = addresses.find((item) => Number(item.address_id) === Number(edit.dataset.editAddress));
      if (address) openAddressForm(address);
    }
    if (makeDefault) {
      const result = await api(`/api/account/addresses/${makeDefault.dataset.defaultAddress}/default`, { method: 'PATCH', body: '{}' });
      await loadAddresses(); notify(result.message);
    }
    if (remove) {
      if (!confirm('Delete this saved address? Addresses already used by an order cannot be deleted.')) return;
      const result = await api(`/api/account/addresses/${remove.dataset.deleteAddress}`, { method: 'DELETE' });
      await loadAddresses(); notify(result.message);
    }
  } catch (error) { notify(error.message, true); }
});

Promise.all([loadProfile(), loadAddresses()]).catch((error) => notify(error.message, true));
