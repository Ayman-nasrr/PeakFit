const form = document.querySelector('#admin-login-form');
const errorBox = document.querySelector('#login-error');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorBox.hidden = true;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const response = await fetch('/api/auth/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin', body: JSON.stringify({ email: form.elements.email.value, password: form.elements.password.value })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Sign in failed.');
    location.replace('/admin');
  } catch (error) {
    errorBox.textContent = error.message;
    errorBox.hidden = false;
  } finally { button.disabled = false; }
});
