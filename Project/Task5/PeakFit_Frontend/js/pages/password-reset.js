import { setFormStatus, notify, isValidEmail } from '../utils/form-validation.js';

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
  return result;
}

const forgotForm = document.querySelector('#forgot-form');
if (forgotForm) {
  forgotForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = forgotForm.elements.email.value.trim();
    if (!isValidEmail(email)) return setFormStatus(forgotForm, 'Enter a valid email address.', 'error');
    const button = forgotForm.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const result = await postJson('/api/auth/forgot-password', { email });
      setFormStatus(forgotForm, result.message, 'success');
      notify('Recovery request submitted', 'Check the backend terminal only if local console delivery was explicitly enabled.');
    } catch (error) { setFormStatus(forgotForm, error.message, 'error'); }
    finally { button.disabled = false; }
  });
}

const resetForm = document.querySelector('#reset-form');
const resetTokenParams = new URLSearchParams(location.hash.slice(1));
const queryResetParams = new URLSearchParams(location.search);
const resetToken = resetTokenParams.get('token') || queryResetParams.get('token') || '';
// Keep bearer reset tokens out of subsequent address-bar copies, query strings,
// fragments and navigation history (including links from earlier releases).
if (resetToken) history.replaceState(null, '', location.pathname);
if (resetForm) {
  resetForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const token = resetToken;
    const password = resetForm.elements.password.value;
    const confirmPassword = resetForm.elements.confirmPassword.value;
    if (!/^[a-f0-9]{64}$/i.test(token)) return setFormStatus(resetForm, 'This reset link is missing or invalid.', 'error');
    if (!password || password.length < 8 || new TextEncoder().encode(password).length > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      return setFormStatus(resetForm, 'Use at least 8 characters, no more than 72 UTF-8 bytes, with uppercase, lowercase and a number.', 'error');
    }
    if (password !== confirmPassword) return setFormStatus(resetForm, 'The passwords do not match.', 'error');
    const button = resetForm.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const result = await postJson('/api/auth/reset-password', { token, password });
      setFormStatus(resetForm, result.message, 'success');
      resetForm.reset();
    } catch (error) { setFormStatus(resetForm, error.message, 'error'); }
    finally { button.disabled = false; }
  });
}
