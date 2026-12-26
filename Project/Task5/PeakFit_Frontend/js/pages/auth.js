import {
  getField, isValidEmail, setFieldError, setFormStatus, notify,
  updatePasswordStrength, attachFieldFeedback
} from '../utils/form-validation.js';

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
function togglePasswordVisibility(form) {
  form.querySelectorAll('[data-toggle-password]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = form.querySelector('#' + button.dataset.togglePassword);
      if (!input) return;
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      button.textContent = reveal ? 'Hide' : 'Show';
      button.setAttribute('aria-label', reveal ? 'Hide password' : 'Show password');
    });
  });
}
function safeNextUrl() {
  const next = new URLSearchParams(location.search).get('next') || '/account';
  return next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/admin') ? next : '/account';
}

function initializeRegister() {
  const form = document.querySelector('[data-register-form]');
  if (!form) return;
  const name = getField(form, 'fullName');
  const email = getField(form, 'email');
  const password = getField(form, 'password');
  const confirm = getField(form, 'confirmPassword');
  const terms = getField(form, 'terms');
  [name, email, password, confirm, terms].forEach((field) => {
    attachFieldFeedback(form, field);
    field.addEventListener('blur', () => validateRegisterField(field));
  });
  function validateRegisterField(field) {
    if (field === name) return setFieldError(form, name, name.value.trim().length < 2 ? 'Enter your full name (at least 2 characters).' : '');
    if (field === email) return setFieldError(form, email, !isValidEmail(email.value) ? 'Enter a valid email address.' : '');
    if (field === password) {
      const value = password.value;
      let message = '';
      if (value.length < 8 || new TextEncoder().encode(value).length > 72) message = 'Use at least 8 characters and no more than 72 UTF-8 bytes.';
      else if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) message = 'Include uppercase, lowercase and a number.';
      setFieldError(form, password, message);
      return !message;
    }
    if (field === confirm) return setFieldError(form, confirm, !confirm.value || confirm.value !== password.value ? 'The passwords do not match.' : '');
    if (field === terms) return setFieldError(form, terms, !terms.checked ? 'You must agree before continuing.' : '');
    return true;
  }
  password.addEventListener('input', () => { updatePasswordStrength(form, password); if (confirm.value) validateRegisterField(confirm); });
  togglePasswordVisibility(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if ([name, email, password, confirm, terms].map(validateRegisterField).some((valid) => !valid)) {
      setFormStatus(form, 'Please correct the highlighted fields and try again.', 'error');
      form.querySelector('[aria-invalid="true"]')?.focus(); return;
    }
    const button = form.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const result = await postJson('/api/auth/register', {
        fullName: name.value.trim(), email: email.value.trim(), password: password.value
      });
      setFormStatus(form, result.message, 'success');
      notify('Account created', 'Your PeakFit account is ready.');
      location.replace('/account');
    } catch (error) { setFormStatus(form, error.message, 'error'); }
    finally { button.disabled = false; }
  });
}

function initializeLogin() {
  const form = document.querySelector('[data-login-form]');
  if (!form) return;
  const email = getField(form, 'email');
  const password = getField(form, 'password');
  [email, password].forEach((field) => {
    attachFieldFeedback(form, field);
    field.addEventListener('blur', () => validateField(field));
  });
  function validateField(field) {
    if (field === email) return setFieldError(form, email, !isValidEmail(email.value) ? 'Enter a valid email address.' : '');
    if (field === password) return setFieldError(form, password, !password.value ? 'Enter your password.' : '');
    return true;
  }
  togglePasswordVisibility(form);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if ([email, password].map(validateField).some((valid) => !valid)) {
      setFormStatus(form, 'Please enter a valid email and password.', 'error');
      form.querySelector('[aria-invalid="true"]')?.focus(); return;
    }
    const button = form.querySelector('button[type="submit"]'); button.disabled = true;
    try {
      const result = await postJson('/api/auth/login', { email: email.value.trim(), password: password.value });
      setFormStatus(form, result.message, 'success');
      notify('Welcome back', 'You are signed in to PeakFit.');
      location.replace(safeNextUrl());
    } catch (error) { setFormStatus(form, error.message, 'error'); }
    finally { button.disabled = false; }
  });
}

initializeRegister();
initializeLogin();
