const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');
const { pool, inTransaction } = require('./db');
const { asyncHandler } = require('./http');
const { cleanString, email, validPassword, requireText, validatePassword, fail } = require('./validation');
const { SESSION_COOKIE_NAMES, LEGACY_SESSION_COOKIE, cookieNameForRole, selectedSession, sessionCandidates } = require('./session-cookies');

const router = express.Router();
// Customer and administrator sessions use separate HttpOnly cookies. A login
// in either portal clears the other portal's cookie to prevent role confusion.
const CUSTOMER_COOKIE = SESSION_COOKIE_NAMES.Customer;
const ADMIN_COOKIE = SESSION_COOKIE_NAMES.Admin;
const COOKIE_MAX_AGE = 2 * 60 * 60 * 1000;
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: COOKIE_MAX_AGE
});
const clearCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/'
});
function clearToken(res, role = null) {
  const names = role === 'Customer' ? [CUSTOMER_COOKIE]
    : role === 'Admin' ? [ADMIN_COOKIE]
      : [CUSTOMER_COOKIE, ADMIN_COOKIE, LEGACY_SESSION_COOKIE];
  for (const name of names) res.clearCookie(name, clearCookieOptions());
}
function issueToken(res, claims) {
  const token = jwt.sign(claims, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
    issuer: 'peakfit-sports',
    audience: 'peakfit-store'
  });
  clearToken(res);
  res.cookie(cookieNameForRole(claims.role), token, cookieOptions());
}

const authenticate = asyncHandler(async (req, res, next) => {
  const activeSession = selectedSession(req.cookies || {});
  const token = activeSession?.token;
  const cookieRole = activeSession?.role || null;
  if (!token) {
    clearToken(res);
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }

  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'peakfit-sports', audience: 'peakfit-store'
    });
  } catch {
    clearToken(res, cookieRole);
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
  if (claims.role !== cookieRole) {
    clearToken(res);
    return res.status(401).json({ error: 'Your session is not valid for this portal. Please sign in again.' });
  }

  if (claims.role === 'Customer') {
    const [rows] = await pool.execute(
      'SELECT customer_id, full_name, email, phone, is_active, auth_version FROM customers WHERE customer_id = ?',
      [claims.id]
    );
    if (!rows.length || !rows[0].is_active || Number(rows[0].auth_version) !== Number(claims.v || 0)) {
      clearToken(res, 'Customer');
      return res.status(401).json({ error: 'This customer account is not active.' });
    }
    req.user = { id: rows[0].customer_id, name: rows[0].full_name, email: rows[0].email, phone: rows[0].phone, role: 'Customer' };
  } else if (claims.role === 'Admin') {
    const [rows] = await pool.execute(
      `SELECT a.admin_id, a.full_name, a.email, a.is_active, a.auth_version, r.role_name AS admin_role
       FROM admins a JOIN roles r ON r.role_id = a.role_id WHERE a.admin_id = ?`,
      [claims.id]
    );
    if (!rows.length || !rows[0].is_active || Number(rows[0].auth_version) !== Number(claims.v || 0)) {
      clearToken(res, 'Admin');
      return res.status(401).json({ error: 'This administrator account is not active.' });
    }
    req.user = { id: rows[0].admin_id, name: rows[0].full_name, email: rows[0].email, role: 'Admin', adminRole: rows[0].admin_role };
  } else {
    clearToken(res);
    return res.status(401).json({ error: 'Invalid account role.' });
  }
  next();
});
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) return res.status(403).json({ error: 'You are not allowed to access this resource.' });
    next();
  };
}
const requireCustomer = [authenticate, requireRole('Customer')];
const requireAdmin = [authenticate, requireRole('Admin')];

router.post('/register', asyncHandler(async (req, res) => {
  const fullName = requireText(req.body.fullName, 'Full name', 100, 2);
  const normalizedEmail = email(req.body.email);
  const password = req.body.password;
  const phone = cleanString(req.body.phone, 20) || null;
  if (!normalizedEmail) throw fail('Enter a valid email address.');
  validatePassword(password);

  const [existing] = await pool.execute(
    'SELECT email FROM customers WHERE email = ? UNION SELECT email FROM admins WHERE email = ?',
    [normalizedEmail, normalizedEmail]
  );
  if (existing.length) throw fail('An account with this email already exists.', 409);

  const passwordHash = await bcrypt.hash(password, 12);
  const customerId = await inTransaction(async (connection) => {
    const [result] = await connection.execute(
      'INSERT INTO customers (full_name, email, password_hash, phone, is_active) VALUES (?, ?, ?, ?, 1)',
      [fullName, normalizedEmail, passwordHash, phone]
    );
    await connection.execute('INSERT INTO carts (customer_id, cart_status) VALUES (?, \'Active\')', [result.insertId]);
    return result.insertId;
  });
  issueToken(res, { id: customerId, role: 'Customer', v: 0 });
  res.status(201).json({ message: 'Your PeakFit account has been created.', user: { id: customerId, name: fullName, email: normalizedEmail, phone, role: 'Customer' } });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const normalizedEmail = email(req.body.email);
  const password = req.body.password;
  if (!normalizedEmail || typeof password !== 'string' || !password) throw fail('Enter a valid email and password.');
  const [rows] = await pool.execute(
    'SELECT customer_id, full_name, email, password_hash, phone, is_active, auth_version FROM customers WHERE email = ?',
    [normalizedEmail]
  );
  if (!rows.length || !rows[0].is_active || !(await bcrypt.compare(password, rows[0].password_hash))) {
    throw fail('Email or password is incorrect.', 401);
  }
  const user = rows[0];
  issueToken(res, { id: user.customer_id, role: 'Customer', v: Number(user.auth_version) });
  res.json({ message: 'You are now signed in.', user: { id: user.customer_id, name: user.full_name, email: user.email, phone: user.phone, role: 'Customer' } });
}));

router.post('/admin/login', asyncHandler(async (req, res) => {
  const normalizedEmail = email(req.body.email);
  const password = req.body.password;
  if (!normalizedEmail || typeof password !== 'string' || !password) throw fail('Enter your administrator email and password.');
  const [rows] = await pool.execute(
    `SELECT a.admin_id, a.full_name, a.email, a.password_hash, a.is_active, a.auth_version, r.role_name AS admin_role
     FROM admins a JOIN roles r ON r.role_id = a.role_id WHERE a.email = ?`,
    [normalizedEmail]
  );
  if (!rows.length || !rows[0].is_active || !(await bcrypt.compare(password, rows[0].password_hash))) {
    throw fail('Email or password is incorrect.', 401);
  }
  const admin = rows[0];
  issueToken(res, { id: admin.admin_id, role: 'Admin', v: Number(admin.auth_version) });
  res.json({ message: 'Administrator signed in.', user: { id: admin.admin_id, name: admin.full_name, email: admin.email, role: 'Admin', adminRole: admin.admin_role } });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  // Revoke any presented role session at the database level as well as clearing
  // browser cookies. This prevents replay of a copied bearer token after logout.
  for (const session of sessionCandidates(req.cookies || {})) {
    try {
      const claims = jwt.verify(session.token, process.env.JWT_SECRET, {
        issuer: 'peakfit-sports', audience: 'peakfit-store'
      });
      if (claims.role !== session.role || !Number.isSafeInteger(Number(claims.id))) continue;
      if (session.role === 'Customer') {
        await pool.execute('UPDATE customers SET auth_version = auth_version + 1 WHERE customer_id = ?', [claims.id]);
      } else if (session.role === 'Admin') {
        await pool.execute('UPDATE admins SET auth_version = auth_version + 1 WHERE admin_id = ?', [claims.id]);
      }
    } catch { /* An expired or invalid cookie is simply cleared below. */ }
  }
  clearToken(res);
  res.set('Cache-Control', 'no-store');
  res.json({ message: 'You have been signed out.' });
}));

router.get('/me', authenticate, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ user: req.user });
});

router.post('/forgot-password', asyncHandler(async (req, res) => {
  const normalizedEmail = email(req.body.email);
  if (!normalizedEmail) throw fail('Enter a valid email address.');
  const [rows] = await pool.execute(
    'SELECT customer_id, email FROM customers WHERE email = ? AND is_active = 1',
    [normalizedEmail]
  );
  const resetMode = String(process.env.RESET_EMAIL_MODE || 'disabled').trim().toLowerCase();
  // Console delivery is strictly a local-development demo. Never write bearer
  // reset tokens to production logs, terminals, hosted log drains or dashboards.
  if (rows.length && resetMode === 'console' && process.env.NODE_ENV !== 'production') {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const minutes = Math.max(5, Math.min(60, Number(process.env.RESET_TOKEN_MINUTES || 30)));
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
    await pool.execute(
      `INSERT INTO password_reset_tokens (customer_id, token_hash, expires_at) VALUES (?, ?, ?)`,
      [rows[0].customer_id, tokenHash, expiresAt]
    );
    const base = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
    const link = `${base}/reset-password.html#token=${rawToken}`;
    console.log(`\n[PeakFit local-only simulated password-reset email]\nTo: ${normalizedEmail}\nReset link (expires in ${minutes} minutes): ${link}\n`);
  }
  res.set('Cache-Control', 'no-store');
  res.json({ message: 'If an active account exists for this email, password reset instructions will be sent if recovery delivery is enabled.' });
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const token = cleanString(req.body.token, 128);
  const password = req.body.password;
  if (!/^[a-f0-9]{64}$/i.test(token)) throw fail('This password-reset link is invalid or expired.', 400);
  validatePassword(password, 'New password');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const [rows] = await pool.execute(
    `SELECT reset_id, customer_id FROM password_reset_tokens
     WHERE token_hash = ? AND used_at IS NULL AND expires_at > SYSUTCDATETIME()`,
    [tokenHash]
  );
  if (!rows.length) throw fail('This password-reset link is invalid or expired.', 400);
  const passwordHash = await bcrypt.hash(password, 12);
  await inTransaction(async (connection) => {
    const [locked] = await connection.execute(
      `SELECT reset_id, customer_id FROM password_reset_tokens WITH (UPDLOCK, ROWLOCK)
       WHERE reset_id = ? AND used_at IS NULL AND expires_at > SYSUTCDATETIME()`,
      [rows[0].reset_id]
    );
    if (!locked.length) throw fail('This password-reset link is invalid or expired.', 400);
    await connection.execute('UPDATE customers SET password_hash = ?, auth_version = auth_version + 1 WHERE customer_id = ?', [passwordHash, rows[0].customer_id]);
    await connection.execute('UPDATE password_reset_tokens SET used_at = SYSUTCDATETIME() WHERE reset_id = ?', [rows[0].reset_id]);
    await connection.execute('DELETE FROM password_reset_tokens WHERE customer_id = ? AND reset_id <> ?', [rows[0].customer_id, rows[0].reset_id]);
  });
  clearToken(res);
  res.json({ message: 'Your password has been updated. Please sign in with your new password.' });
}));

module.exports = { router, authenticate, requireRole, requireCustomer, requireAdmin, issueToken, clearToken };
