require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { pool, pingDatabase } = require('./src/db');
const { asyncHandler } = require('./src/http');
const auth = require('./src/auth');
const { SESSION_COOKIE_NAMES, sessionCandidates } = require('./src/session-cookies');
const { assertRuntimeConfig } = require('./src/config-validation');
const { isAllowedMutationOrigin, isValidCsrfToken } = require('./src/security');
const { router: customerRouter } = require('./src/customer');
const { router: adminRouter } = require('./src/admin');
const { router: catalogRouter } = require('./src/catalog');
const { router: paymentsRouter } = require('./src/paymob-routes');

const app = express();
assertRuntimeConfig(process.env);
const PORT = Number(process.env.PORT || 3000);
const FRONTEND_DIR = path.resolve(process.env.FRONTEND_DIR || path.resolve(__dirname, '../../Task5/PeakFit_Frontend'));
const CUSTOMER_UI = path.resolve(__dirname, 'customer-ui');
const ADMIN_UI = path.resolve(__dirname, 'admin-ui');
const STORAGE_DIR = path.resolve(__dirname, 'storage');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set in .env and contain at least 32 characters.');
}

app.disable('x-powered-by');
const trustProxySetting = String(process.env.TRUST_PROXY || '').trim().toLowerCase();
const trustProxy = trustProxySetting === 'true' ? true
  : trustProxySetting === 'false' || trustProxySetting === '' ? false
    : /^\d+$/.test(trustProxySetting) ? Number(trustProxySetting) : false;
app.set('trust proxy', trustProxy);
app.use(helmet({
  referrerPolicy: { policy: 'no-referrer' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    }
  }
}));
// Bound API traffic and reject cross-site mutations before parsing request
// bodies, so abusive requests cannot consume parser work before the controls run.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ipv6Subnet: 56,
  message: { error: 'Too many requests. Please wait before trying again.' }
});
app.use('/api', apiLimiter);

// Mutating browser requests must originate from the configured storefront
// origin. This blocks cross-site form/fetch attempts against cookie sessions.
function sameOriginMutationGuard(req, res, next) {
  if (req.path === '/payments/paymob/webhook') return next();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const fetchSite = String(req.get('sec-fetch-site') || '').toLowerCase();
  if (fetchSite === 'cross-site') return res.status(403).json({ error: 'Cross-site requests are not allowed.' });
  const origin = req.get('origin');
  if (!origin) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ error: 'Request origin could not be verified.' });
    }
    return next(); // Allows local CLI-based development checks only.
  }
  let expectedOrigin;
  try {
    expectedOrigin = process.env.APP_BASE_URL
      ? new URL(process.env.APP_BASE_URL).origin
      : `${req.protocol}://${req.get('host')}`;
  } catch {
    return res.status(500).json({ error: 'The application origin is not configured correctly.' });
  }
  if (!isAllowedMutationOrigin(origin, expectedOrigin)) return res.status(403).json({ error: 'Request origin could not be verified.' });
  next();
}
app.use(cookieParser());
app.use((req, res, next) => {
  if (['GET', 'HEAD'].includes(req.method)) {
    const token = String(req.cookies?.peakfit_csrf || '');
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      res.cookie('peakfit_csrf', randomBytes(32).toString('hex'), { httpOnly: false, secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 2 * 60 * 60 * 1000 });
    }
  }
  next();
});
app.use('/api', sameOriginMutationGuard);
app.use('/api', (req, res, next) => {
  if (req.path === '/payments/paymob/webhook' || !['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (!isValidCsrfToken(req.cookies?.peakfit_csrf, req.get('x-csrf-token'))) return res.status(403).json({ error: 'The security token is missing or expired. Refresh the page and try again.' });
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use('/api/account', (_req, res, next) => { res.set('Cache-Control', 'no-store, private'); next(); });
app.use('/api/auth', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api/payments', paymentsRouter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ipv6Subnet: 56,
  message: { error: 'Too many account requests. Please try again in a few minutes.' }
});
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ipv6Subnet: 56,
  message: { error: 'Too many administrator sign-in attempts. Please wait before trying again.' }
});
app.use('/api/auth', (req, res, next) => {
  if (req.path === '/admin/login') return adminLoginLimiter(req, res, next);
  const sensitiveRoutes = new Set(['/register', '/login', '/admin/login', '/forgot-password', '/reset-password']);
  if (sensitiveRoutes.has(req.path)) return authLimiter(req, res, next);
  next();
}, auth.router);
app.use('/api/account', customerRouter);
app.use('/api/catalog', catalogRouter);
app.use('/api/admin', (_req, res, next) => { res.set('Cache-Control', 'no-store, private'); next(); }, auth.requireAdmin, adminRouter);

app.get('/health', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'ok' }); // Public liveness probe; no infrastructure details.
});
app.get('/health/ready', async (_req, res) => {
  try {
    await pingDatabase();
    res.set('Cache-Control', 'no-store');
    res.json({ status: 'ready' });
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') console.error('Readiness probe failed:', error.message);
    res.status(503).json({ status: 'not-ready' });
  }
});

// Public SEO endpoints and stable product URLs use the configured public origin.
app.get('/robots.txt', (_req, res) => {
  const origin = process.env.APP_BASE_URL || `${_req.protocol}://${_req.get('host')}`;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /my-orders\nDisallow: /checkout.html\nDisallow: /invoice.html\nSitemap: ${origin.replace(/\/$/, '')}/sitemap.xml\n`);
});
app.get('/sitemap.xml', asyncHandler(async (_req, res) => {
  const origin = (process.env.APP_BASE_URL || `${_req.protocol}://${_req.get('host')}`).replace(/\/$/, '');
  const [products] = await pool.execute("SELECT product_id, product_name FROM products WHERE deleted_at IS NULL AND product_status <> 'Discontinued'");
  const pages = ['/', '/products.html', '/about.html', '/faq.html', '/contact.html', '/privacy.html', '/terms.html', '/returns.html'];
  const urls = [...pages.map((url) => `${origin}${url}`), ...products.map((product) => `${origin}/products/${encodeURIComponent(product.product_id)}/${encodeURIComponent(String(product.product_name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))}`)];
  const xml = urls.map((url) => `  <url><loc>${url.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</loc></url>`).join('\n');
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>`);
}));
app.get('/products/:productId/:slug', (req, res, next) => {
  if (!/^\d+$/.test(req.params.productId)) return next();
  res.set('X-Robots-Tag', 'index, follow');
  res.sendFile(path.join(FRONTEND_DIR, 'product-details.html'), (error) => {
    if (error && !res.headersSent) next(error);
  });
});

function clearAuthCookie(res) {
  const options = { httpOnly: true, secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' };
  res.clearCookie(SESSION_COOKIE_NAMES.Customer, options);
  res.clearCookie(SESSION_COOKIE_NAMES.Admin, options);
  res.clearCookie('peakfit_access', options);
}
async function readPageRole(req) {
  const candidates = sessionCandidates(req.cookies || {});
  for (const { role: cookieRole, token } of candidates) {
    try {
      const claims = jwt.verify(token, process.env.JWT_SECRET, {
        issuer: 'peakfit-sports', audience: 'peakfit-store'
      });
      if (claims.role !== cookieRole) continue;
      if (cookieRole === 'Customer') {
        const [rows] = await pool.execute('SELECT customer_id, auth_version FROM customers WHERE customer_id = ? AND is_active = 1', [claims.id]);
        if (rows.length && Number(rows[0].auth_version) === Number(claims.v || 0)) return 'Customer';
      } else {
        const [rows] = await pool.execute('SELECT admin_id, auth_version FROM admins WHERE admin_id = ? AND is_active = 1', [claims.id]);
        if (rows.length && Number(rows[0].auth_version) === Number(claims.v || 0)) return 'Admin';
      }
    } catch { /* Invalid or expired cookie is treated as signed out. */ }
  }
  return null;
}

app.get('/account', async (req, res) => {
  const role = await readPageRole(req);
  if (role !== 'Customer') {
    if (!role) clearAuthCookie(res);
    res.set('Cache-Control', 'no-store, private');
    return res.redirect(role === 'Admin' ? '/admin' : '/login.html?next=%2Faccount');
  }
  res.set('Cache-Control', 'no-store, private');
  res.sendFile(path.join(CUSTOMER_UI, 'account.html'));
});

app.get('/my-orders', async (req, res) => {
  const role = await readPageRole(req);
  if (role !== 'Customer') {
    if (!role) clearAuthCookie(res);
    res.set('Cache-Control', 'no-store, private');
    return res.redirect(role === 'Admin' ? '/admin' : '/login.html?next=%2Fmy-orders');
  }
  res.set('Cache-Control', 'no-store, private');
  res.sendFile(path.join(CUSTOMER_UI, 'orders.html'));
});

app.get(['/customer/login', '/customer/login.html'], (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.redirect('/login.html');
});
app.get(['/admin/login', '/admin/login.html'], (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(ADMIN_UI, 'login.html'));
});
app.get(['/admin', '/admin/*'], async (req, res) => {
  const role = await readPageRole(req);
  if (role !== 'Admin') {
    if (!role) clearAuthCookie(res);
    res.set('Cache-Control', 'no-store, private');
    return res.redirect(role === 'Customer' ? '/account' : '/admin/login');
  }
  res.set('Cache-Control', 'no-store, private');
  res.sendFile(path.join(ADMIN_UI, 'index.html'));
});

// Front-end support assets and user-uploaded product images.
app.use('/protected-assets', (req, res, next) => {
  if (/\.html?$/i.test(req.path)) return res.status(404).end();
  next();
}, express.static(CUSTOMER_UI, { fallthrough: false, maxAge: '1h' }));
app.use('/admin-assets', (req, res, next) => {
  if (/\.html?$/i.test(req.path)) return res.status(404).end();
  next();
}, express.static(ADMIN_UI, { fallthrough: false, maxAge: '1h' }));
app.use('/uploads', express.static(STORAGE_DIR, { fallthrough: false, maxAge: '1d', immutable: true }));
app.use(express.static(FRONTEND_DIR, { extensions: ['html'], index: 'index.html' }));

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
app.use((req, res) => {
  if (req.accepts('html')) return res.status(404).send('Page not found.');
  res.status(404).json({ error: 'Resource not found.' });
});

app.use((error, _req, res, _next) => {
  if (error?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Each image must be 5 MB or smaller.' });
  if (error?.code === 'LIMIT_FILE_COUNT') return res.status(400).json({ error: 'Upload up to 8 images at a time.' });
  if (String(error?.code || '').startsWith('LIMIT_')) return res.status(400).json({ error: 'The image upload did not meet the upload limits.' });
  if (error?.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request body contains invalid JSON.' });
  if (error?.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A record with the same email, SKU or name already exists.' });
  if (error?.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ error: 'This record is used by another record and cannot be deleted.' });
  if (error?.expose === true && error.status && error.status < 500) return res.status(error.status).json({ error: error.message });
  if (process.env.NODE_ENV === 'production') {
    console.error('Unhandled request error:', { name: error?.name || 'Error', code: error?.code || 'UNKNOWN' });
  } else {
    console.error('Unhandled request error:', error);
  }
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const server = app.listen(PORT, async () => {
  // Bound slow headers and request bodies to reduce slow-client resource exhaustion.
  server.headersTimeout = 65_000;
  server.requestTimeout = 120_000;
  server.keepAliveTimeout = 5_000;
  try {
    await pingDatabase();
    console.log(`PeakFit backend running at http://localhost:${PORT} (SQL Server connected)`);
  } catch (error) {
    if (process.env.NODE_ENV === 'production') {
      console.error('PeakFit server started, but SQL Server connection failed:', { name: error?.name || 'Error', code: error?.code || 'UNKNOWN' });
    } else {
      console.error('PeakFit server started, but SQL Server connection failed:', error.message);
      console.error('Check .env, confirm SQL Server TCP/IP is enabled, and verify the PeakFit_Sports schema and seed data.');
    }
  }
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);


