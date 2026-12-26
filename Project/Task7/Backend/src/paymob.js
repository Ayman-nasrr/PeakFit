const crypto = require('node:crypto');
const { pool, inTransaction } = require('./db');
const { fail } = require('./validation');

const PAYMOB_METHOD = 'Paymob Test';
const DEFAULT_BASE_URL = 'https://accept.paymob.com';
const HMAC_FIELDS = Object.freeze([
  (obj) => obj.amount_cents,
  (obj) => obj.created_at,
  (obj) => obj.currency,
  (obj) => obj.error_occured,
  (obj) => obj.has_parent_transaction,
  (obj) => obj.id,
  (obj) => obj.integration_id,
  (obj) => obj.is_3d_secure,
  (obj) => obj.is_auth,
  (obj) => obj.is_capture,
  (obj) => obj.is_refunded,
  (obj) => obj.is_standalone_payment,
  (obj) => obj.is_voided,
  (obj) => obj.order?.id,
  (obj) => obj.owner,
  (obj) => obj.pending,
  (obj) => obj.source_data?.pan,
  (obj) => obj.source_data?.sub_type,
  (obj) => obj.source_data?.type,
  (obj) => obj.success
]);

function paymobConfig(env = process.env) {
  return {
    baseUrl: String(env.PAYMOB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    secretKey: String(env.PAYMOB_SECRET_KEY || '').trim(),
    publicKey: String(env.PAYMOB_PUBLIC_KEY || '').trim(),
    hmacSecret: String(env.PAYMOB_HMAC_SECRET || '').trim(),
    integrationId: Number(env.PAYMOB_INTEGRATION_ID_CARD),
    appBaseUrl: String(env.APP_BASE_URL || '').replace(/\/+$/, '')
  };
}

function isPaymobConfigured(env = process.env) {
  const config = paymobConfig(env);
  return /^https:\/\//i.test(config.baseUrl)
    && config.secretKey.startsWith('sk_test_')
    && config.publicKey.startsWith('pk_test_')
    && config.hmacSecret.length >= 16
    && Number.isSafeInteger(config.integrationId) && config.integrationId > 0
    && /^https:\/\//i.test(config.appBaseUrl);
}

function requirePaymobConfig(env = process.env) {
  if (!isPaymobConfigured(env)) {
    throw fail('Paymob test mode is not configured. Add the Paymob test keys, card integration ID, HMAC secret, and public APP_BASE_URL to the backend environment.', 503);
  }
  return paymobConfig(env);
}

function verifyTransactionPostHmac(obj, receivedHmac, secret = paymobConfig().hmacSecret) {
  if (!obj || typeof obj !== 'object' || typeof receivedHmac !== 'string' || !/^[a-f0-9]{128}$/i.test(receivedHmac)) return false;
  const values = HMAC_FIELDS.map((read) => read(obj));
  if (values.some((value) => value === undefined || value === null)) return false;
  const message = values.map((value) => String(value)).join('');
  const expected = crypto.createHmac('sha512', secret).update(message, 'utf8').digest();
  const received = Buffer.from(receivedHmac, 'hex');
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

function checkoutUrl(baseUrl, publicKey, clientSecret) {
  const url = new URL('/unifiedcheckout/', baseUrl);
  url.searchParams.set('publicKey', publicKey);
  url.searchParams.set('clientSecret', clientSecret);
  return url.toString();
}

async function createPaymobCheckout({ paymentId, customerId, orderId }, env = process.env) {
  const config = requirePaymobConfig(env);
  const [rows] = await pool.execute(
    `SELECT p.payment_id, p.amount, p.payment_status, o.order_id,
            c.email, a.recipient_name, a.phone, a.city, a.area, a.street_address, a.postal_code
     FROM payments p
     JOIN orders o ON o.order_id = p.order_id
     JOIN customers c ON c.customer_id = o.customer_id
     JOIN addresses a ON a.address_id = o.shipping_address_id AND a.customer_id = o.customer_id
     WHERE p.payment_id = ? AND o.order_id = ? AND o.customer_id = ? AND p.payment_method = ?`,
    [paymentId, orderId, customerId, PAYMOB_METHOD]
  );
  const payment = rows[0];
  if (!payment) throw fail('The order payment could not be found.', 404);
  if (payment.payment_status !== 'Pending') throw fail('This order payment is no longer pending.', 409);

  const amountCents = Math.round(Number(payment.amount) * 100);
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) throw fail('The order amount is invalid for online payment.', 409);
  const nameParts = String(payment.recipient_name || 'PeakFit Customer').trim().split(/\s+/).filter(Boolean);
  const firstName = (nameParts.shift() || 'PeakFit').slice(0, 50);
  const lastName = (nameParts.join(' ') || 'Customer').slice(0, 50);
  const phone = String(payment.phone || '').trim();
  if (!phone) throw fail('Add a phone number to the delivery address before paying online.', 400);

  const body = {
    amount: amountCents,
    currency: 'EGP',
    payment_methods: [config.integrationId],
    items: [{ name: `PeakFit Order ${orderId}`, amount: amountCents, description: 'Order total including delivery and tax', quantity: 1 }],
    billing_data: {
      apartment: 'NA', first_name: firstName, last_name: lastName,
      street: String(payment.street_address || 'NA').slice(0, 200), building: 'NA',
      phone_number: phone, city: String(payment.city || 'NA').slice(0, 80), country: 'EGY',
      email: String(payment.email || 'customer@peakfit.local').slice(0, 100),
      floor: 'NA', state: String(payment.area || 'NA').slice(0, 80),
      postal_code: String(payment.postal_code || 'NA').slice(0, 20)
    },
    customer: { first_name: firstName, last_name: lastName, email: String(payment.email || 'customer@peakfit.local').slice(0, 100) },
    extras: { peakfit_order_id: String(orderId) },
    special_reference: `PF-ORDER-${orderId}`,
    expiration: 3600,
    notification_url: `${config.appBaseUrl}/api/payments/paymob/webhook`,
    redirection_url: `${config.appBaseUrl}/order-confirmation.html?orderId=${encodeURIComponent(orderId)}`
  };

  let response;
  try {
    response = await fetch(`${config.baseUrl}/v1/intention/`, {
      method: 'POST',
      headers: { Authorization: `Token ${config.secretKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw fail('Paymob could not be reached. The order remains unpaid; cancel it from My Orders before trying again.', 502);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.client_secret || !data.intention_order_id) {
    throw fail('Paymob could not start the test payment. Check the test key and card integration ID.', 502);
  }

  const providerOrderRef = String(data.intention_order_id);
  const [updated] = await pool.execute(
    `UPDATE payments SET provider_order_ref = ?
     WHERE payment_id = ? AND payment_status = 'Pending' AND payment_method = ?`,
    [providerOrderRef, paymentId, PAYMOB_METHOD]
  );
  if (!updated.affectedRows) throw fail('The pending payment changed before checkout could start.', 409);
  return { checkoutUrl: checkoutUrl(config.baseUrl, config.publicKey, String(data.client_secret)) };
}

async function processPaymobCallback(body, receivedHmac, env = process.env) {
  const config = requirePaymobConfig(env);
  const obj = body?.obj;
  if (body?.type !== 'TRANSACTION' || !obj || !verifyTransactionPostHmac(obj, receivedHmac, config.hmacSecret)) {
    throw fail('Paymob callback signature is invalid.', 401);
  }
  const providerTransactionId = String(obj.id || '').trim();
  const providerOrderRef = String(obj.order?.id || '').trim();
  const amountCents = Number(obj.amount_cents);
  if (!providerTransactionId || !providerOrderRef || !Number.isSafeInteger(amountCents)) {
    throw fail('Paymob callback is missing transaction identifiers.', 400);
  }
  if (String(obj.currency).toUpperCase() !== 'EGP' || Number(obj.integration_id) !== config.integrationId) {
    throw fail('Paymob callback does not match the configured test integration.', 409);
  }

  const fullyRefunded = obj.is_refunded === true && Number(obj.refunded_amount_cents || 0) >= amountCents;
  const eventStatus = fullyRefunded ? 'Refunded'
    : obj.pending === true ? 'Pending'
      : obj.success === true && obj.error_occured !== true ? 'Paid' : 'Failed';
  const eventKey = `${providerTransactionId}:${eventStatus}`.slice(0, 160);
  return inTransaction(async (connection) => {
    const [payments] = await connection.execute(
      `SELECT TOP (1) payment_id, order_id, amount, payment_status
       FROM payments WITH (UPDLOCK, HOLDLOCK)
       WHERE payment_method = ? AND provider_order_ref = ?`,
      [PAYMOB_METHOD, providerOrderRef]
    );
    const payment = payments[0];
    if (!payment) throw fail('Paymob callback does not match a PeakFit payment.', 404);
    if (Math.round(Number(payment.amount) * 100) !== amountCents) {
      throw fail('Paymob callback amount does not match the order total.', 409);
    }

    const [events] = await connection.execute(
      'SELECT event_key FROM payment_provider_events WITH (UPDLOCK, HOLDLOCK) WHERE event_key = ?',
      [eventKey]
    );
    if (events.length) return { accepted: true, duplicate: true, paymentStatus: payment.payment_status };

    await connection.execute(
      `INSERT INTO payment_provider_events (event_key, provider_transaction_id, payment_id, order_id, event_status)
       VALUES (?, ?, ?, ?, ?)`,
      [eventKey, providerTransactionId, payment.payment_id, payment.order_id, eventStatus]
    );

    const current = String(payment.payment_status);
    const next = current === 'Refunded' ? 'Refunded'
      : eventStatus === 'Refunded' && current === 'Paid' ? 'Refunded'
        : eventStatus === 'Paid' ? 'Paid'
          : current === 'Pending' && eventStatus === 'Failed' ? 'Failed' : current;
    if (next !== current) {
      await connection.execute(
        `UPDATE payments
         SET payment_status = ?, transaction_ref = ?,
             paid_at = CASE WHEN ? = 'Paid' THEN COALESCE(paid_at, SYSDATETIME()) ELSE paid_at END
         WHERE payment_id = ?`,
        [next, providerTransactionId, next, payment.payment_id]
      );
    }
    return { accepted: true, duplicate: false, paymentStatus: next };
  });
}

module.exports = { PAYMOB_METHOD, isPaymobConfigured, paymobConfig, requirePaymobConfig, verifyTransactionPostHmac, checkoutUrl, createPaymobCheckout, processPaymobCallback };

