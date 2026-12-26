const PLACEHOLDER_PATTERNS = [
  /^replace[-_]/i,
  /change[-_]?me/i,
  /example/i,
  /your[-_]?secret/i,
  /password123/i
];

function isPlaceholder(value) {
  const candidate = String(value || '').trim();
  return !candidate || PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(candidate));
}

function validateRuntimeConfig(env = process.env) {
  if (String(env.NODE_ENV || '').toLowerCase() !== 'production') return [];
  const errors = [];
  const secret = String(env.JWT_SECRET || '');
  if (secret.length < 64 || isPlaceholder(secret)) errors.push('JWT_SECRET must be a unique random value of at least 64 characters in production.');
  let appUrl;
  try { appUrl = new URL(String(env.APP_BASE_URL || '')); }
  catch { appUrl = null; }
  if (!appUrl || appUrl.protocol !== 'https:' || appUrl.username || appUrl.password || appUrl.pathname !== '/' || appUrl.search || appUrl.hash) {
    errors.push('APP_BASE_URL must be the public HTTPS origin (scheme and host only) in production.');
  }
  if (String(env.COOKIE_SECURE).toLowerCase() !== 'true') errors.push('COOKIE_SECURE must be true in production.');
  if (String(env.DB_ENCRYPT).toLowerCase() !== 'true') errors.push('DB_ENCRYPT must be true in production.');
  if (String(env.DB_TRUST_SERVER_CERTIFICATE).toLowerCase() !== 'false') errors.push('DB_TRUST_SERVER_CERTIFICATE must be false in production.');
  if (!String(env.DB_HOST || '').trim()) errors.push('DB_HOST must name the production SQL Server host.');
  if (!String(env.DB_NAME || '').trim()) errors.push('DB_NAME must name the production database.');
  if (!String(env.DB_USER || '').trim()) errors.push('DB_USER must name the least-privilege application login.');
  const dbPort = Number(env.DB_PORT || 1433);
  if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) errors.push('DB_PORT must be a valid TCP port.');
  if (isPlaceholder(env.DB_PASSWORD)) errors.push('DB_PASSWORD must be set to a production database credential.');
  const proxySetting = String(env.TRUST_PROXY || 'false').trim().toLowerCase();
  if (!(proxySetting === 'true' || proxySetting === 'false' || /^\d+$/.test(proxySetting))) {
    errors.push('TRUST_PROXY must be true, false, or a non-negative proxy hop count.');
  }
  if (String(env.RESET_EMAIL_MODE || 'disabled').toLowerCase() !== 'disabled') {
    errors.push('RESET_EMAIL_MODE must be disabled until a production email delivery provider is configured.');
  }
  return errors;
}

function assertRuntimeConfig(env = process.env) {
  const errors = validateRuntimeConfig(env);
  if (errors.length) throw new Error(`Production configuration is unsafe:\n- ${errors.join('\n- ')}`);
}

module.exports = { validateRuntimeConfig, assertRuntimeConfig, isPlaceholder };
