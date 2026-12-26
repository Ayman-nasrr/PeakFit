const express = require('express');
const bcrypt = require('bcryptjs');
const { pool, inTransaction } = require('./db');
const { asyncHandler } = require('./http');
const { requireCustomer } = require('./auth');
const { cleanString, email, requireText, validatePassword, fail, positiveId, integer } = require('./validation');
const { parseCartLine } = require('./cart-validation');
const { parseCheckoutRequest, calculateCheckoutTotals } = require('./checkout-workflow');
const { normalizeCouponCode, validateCoupon } = require('./coupon-workflow');
const { applyCancellation } = require('./order-operations');
const { PAYMOB_METHOD, isPaymobConfigured, createPaymobCheckout } = require('./paymob');
const { randomUUID } = require('node:crypto');

function isSandboxCardPaymentEnabled(env = process.env) {
  return env.NODE_ENV !== 'production' && env.DEMO_CARD_PAYMENT_ENABLED === 'true';
}

const router = express.Router();
router.use(...requireCustomer);

async function ensureActiveCart(connection, customerId) {
  const [rows] = await connection.execute(
    'SELECT TOP (1) cart_id, cart_status FROM carts WITH (UPDLOCK, HOLDLOCK) WHERE customer_id = ?',
    [customerId]
  );
  if (rows.length) {
    const cartId = Number(rows[0].cart_id);
    if (rows[0].cart_status !== 'Active') {
      await connection.execute(
        "UPDATE carts SET cart_status = 'Active', updated_at = SYSDATETIME() WHERE cart_id = ?",
        [cartId]
      );
    }
    return cartId;
  }
  const [created] = await connection.execute(
    "INSERT INTO carts (customer_id, cart_status) VALUES (?, 'Active')",
    [customerId]
  );
  return Number(created.insertId);
}

async function addCartLineOnConnection(connection, customerId, line) {
  const cartId = await ensureActiveCart(connection, customerId);
  let variantSql;
  let variantParams;
  if (line.variantId) {
    variantSql = `SELECT TOP (1) p.product_id, p.product_name, v.variant_id, v.variant_name,
                         v.variant_sku, v.price, v.stock_quantity
                  FROM products p
                  JOIN product_variants v ON v.product_id = p.product_id
                  WHERE p.product_id = ? AND v.variant_id = ? AND v.is_active = 1
                    AND p.deleted_at IS NULL AND p.product_status = 'Active'`;
    variantParams = [line.productId, line.variantId];
  } else if (line.variant) {
    variantSql = `SELECT TOP (1) p.product_id, p.product_name, v.variant_id, v.variant_name,
                         v.variant_sku, v.price, v.stock_quantity
                  FROM products p
                  JOIN product_variants v ON v.product_id = p.product_id
                  WHERE p.product_id = ? AND v.variant_name = ? AND v.is_active = 1
                    AND p.deleted_at IS NULL AND p.product_status = 'Active'
                  ORDER BY v.variant_id ASC`;
    variantParams = [line.productId, line.variant];
  } else if (line.sku) {
    variantSql = `SELECT TOP (1) p.product_id, p.product_name, v.variant_id, v.variant_name,
                         v.variant_sku, v.price, v.stock_quantity
                  FROM products p
                  JOIN product_variants v ON v.product_id = p.product_id
                  WHERE p.product_id = ? AND v.variant_sku = ? AND v.is_active = 1
                    AND p.deleted_at IS NULL AND p.product_status = 'Active'`;
    variantParams = [line.productId, line.sku];
  } else {
    variantSql = `SELECT TOP (1) p.product_id, p.product_name, v.variant_id, v.variant_name,
                         v.variant_sku, v.price, v.stock_quantity
                  FROM products p
                  JOIN product_variants v ON v.product_id = p.product_id
                  WHERE p.product_id = ? AND v.is_active = 1
                    AND p.deleted_at IS NULL AND p.product_status = 'Active'
                  ORDER BY v.variant_id ASC`;
    variantParams = [line.productId];
  }

  const [variantRows] = await connection.execute(variantSql, variantParams);
  if (!variantRows.length) throw fail('This product option is no longer available.', 404);
  const selected = variantRows[0];
  const stock = Number(selected.stock_quantity);
  if (stock < 1) throw fail('This product option is out of stock.', 409);

  const [existing] = await connection.execute(
    'SELECT cart_item_id, quantity FROM cart_items WITH (UPDLOCK, HOLDLOCK) WHERE cart_id = ? AND variant_id = ?',
    [cartId, selected.variant_id]
  );
  const nextQuantity = (existing.length ? Number(existing[0].quantity) : 0) + line.quantity;
  if (nextQuantity > stock) {
    throw fail(`Only ${Math.max(0, stock - (existing.length ? Number(existing[0].quantity) : 0))} more units are available for this option.`, 409);
  }

  if (existing.length) {
    await connection.execute(
      'UPDATE cart_items SET quantity = ? WHERE cart_item_id = ?',
      [nextQuantity, existing[0].cart_item_id]
    );
  } else {
    await connection.execute(
      'INSERT INTO cart_items (cart_id, product_id, variant_id, quantity) VALUES (?, ?, ?, ?)',
      [cartId, selected.product_id, selected.variant_id, line.quantity]
    );
  }
  await connection.execute('UPDATE carts SET updated_at = SYSDATETIME() WHERE cart_id = ?', [cartId]);
}

async function loadCustomerCart(customerId) {
  const [cartRows] = await pool.execute(
    "SELECT TOP (1) cart_id FROM carts WHERE customer_id = ? AND cart_status = 'Active' ORDER BY cart_id DESC",
    [customerId]
  );
  if (!cartRows.length) return { cartId: null, items: [], summary: { itemCount: 0, subtotal: 0 } };

  const [rows] = await pool.execute(
    `SELECT ci.cart_item_id, ci.product_id, ci.variant_id, ci.quantity,
            p.product_name, v.variant_name, v.variant_sku, v.price AS unit_price,
            v.stock_quantity AS available_stock, COALESCE(pi.image_path, p.image_url) AS image
     FROM cart_items ci
     JOIN products p ON p.product_id = ci.product_id
     JOIN product_variants v ON v.variant_id = ci.variant_id AND v.product_id = ci.product_id
     OUTER APPLY (
       SELECT TOP (1) image_path FROM product_images
       WHERE product_id = p.product_id
       ORDER BY is_main DESC, sort_order ASC, image_id ASC
     ) pi
     WHERE ci.cart_id = ?
     ORDER BY ci.added_at DESC, ci.cart_item_id DESC`,
    [cartRows[0].cart_id]
  );
  const items = rows.map((row) => ({
    cartItemId: Number(row.cart_item_id),
    productId: String(row.product_id),
    productName: row.product_name,
    unitPrice: Number(row.unit_price),
    quantity: Number(row.quantity),
    variant: row.variant_name || 'Standard',
    variantId: Number(row.variant_id),
    image: row.image || '',
    sku: row.variant_sku || '',
    availableStock: Number(row.available_stock)
  }));
  return {
    cartId: Number(cartRows[0].cart_id),
    items,
    summary: {
      itemCount: items.reduce((total, item) => total + item.quantity, 0),
      subtotal: items.reduce((total, item) => total + item.unitPrice * item.quantity, 0)
    }
  };
}

router.get('/cart', asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ cart: await loadCustomerCart(req.user.id) });
}));

router.post('/cart/items', asyncHandler(async (req, res) => {
  const line = parseCartLine(req.body);
  await inTransaction((connection) => addCartLineOnConnection(connection, req.user.id, line));
  res.status(201).json({ message: 'Item added to your saved cart.', cart: await loadCustomerCart(req.user.id) });
}));

router.post('/cart/merge', asyncHandler(async (req, res) => {
  const incoming = req.body?.items;
  if (!Array.isArray(incoming) || incoming.length > 40) throw fail('Send a valid cart containing up to 40 items.');
  const lines = incoming.map(parseCartLine);
  await inTransaction(async (connection) => {
    for (const line of lines) await addCartLineOnConnection(connection, req.user.id, line);
  });
  res.json({ message: 'Guest cart merged into your account.', cart: await loadCustomerCart(req.user.id) });
}));

router.patch('/cart/items/:variantId', asyncHandler(async (req, res) => {
  const variantId = positiveId(req.params.variantId);
  const quantity = integer(req.body?.quantity, { min: 1, max: 1000 });
  if (!variantId) throw fail('Invalid cart item option.');
  if (!quantity) throw fail('Quantity must be a whole number between 1 and 1000.');

  await inTransaction(async (connection) => {
    const [rows] = await connection.execute(
      `SELECT ci.cart_item_id, v.stock_quantity
       FROM carts c
       JOIN cart_items ci ON ci.cart_id = c.cart_id
       JOIN product_variants v ON v.variant_id = ci.variant_id
       WHERE c.customer_id = ? AND c.cart_status = 'Active' AND ci.variant_id = ?`,
      [req.user.id, variantId]
    );
    if (!rows.length) throw fail('Cart item was not found.', 404);
    if (quantity > Number(rows[0].stock_quantity)) throw fail(`Only ${Number(rows[0].stock_quantity)} units are available for this option.`, 409);
    await connection.execute('UPDATE cart_items SET quantity = ? WHERE cart_item_id = ?', [quantity, rows[0].cart_item_id]);
    await connection.execute('UPDATE carts SET updated_at = SYSDATETIME() WHERE customer_id = ?', [req.user.id]);
  });
  res.json({ message: 'Cart quantity updated.', cart: await loadCustomerCart(req.user.id) });
}));

router.delete('/cart/items/:variantId', asyncHandler(async (req, res) => {
  const variantId = positiveId(req.params.variantId);
  if (!variantId) throw fail('Invalid cart item option.');
  await inTransaction(async (connection) => {
    const [ownedRows] = await connection.execute(
      `SELECT ci.cart_item_id
       FROM cart_items ci
       JOIN carts c ON c.cart_id = ci.cart_id
       WHERE c.customer_id = ? AND c.cart_status = 'Active' AND ci.variant_id = ?`,
      [req.user.id, variantId]
    );
    if (!ownedRows.length) throw fail('Cart item was not found.', 404);
    await connection.execute('DELETE FROM cart_items WHERE cart_item_id = ?', [ownedRows[0].cart_item_id]);
    await connection.execute('UPDATE carts SET updated_at = SYSDATETIME() WHERE customer_id = ?', [req.user.id]);
  });
  res.json({ message: 'Item removed from cart.', cart: await loadCustomerCart(req.user.id) });
}));

router.delete('/cart', asyncHandler(async (req, res) => {
  await inTransaction(async (connection) => {
    await connection.execute(
      `DELETE ci FROM cart_items ci
       JOIN carts c ON c.cart_id = ci.cart_id
       WHERE c.customer_id = ? AND c.cart_status = 'Active'`,
      [req.user.id]
    );
    await connection.execute('UPDATE carts SET updated_at = SYSDATETIME() WHERE customer_id = ?', [req.user.id]);
  });
  res.json({ message: 'Cart cleared.', cart: await loadCustomerCart(req.user.id) });
}));

// Checkout data is always loaded from SQL Server so the browser cannot choose
// product prices, inventory, or shipping fees.
function configuredTaxRate() {
  const value = Number(process.env.TAX_RATE ?? '0.14');
  if (!Number.isFinite(value) || value < 0 || value > 1) throw fail('The configured tax rate is invalid.', 500);
  return value;
}

async function findCouponQuote(connection, customerId, couponCode, subtotal) {
  const normalized = normalizeCouponCode(couponCode);
  if (!normalized) return { coupon: null, discountAmount: 0 };
  const [couponRows] = await connection.execute(
    `SELECT coupon_id, code, discount_type, discount_value, minimum_order_value,
            maximum_discount_amount, starts_at, expires_at, usage_limit,
            per_customer_limit, usage_count, is_active
     FROM coupons WITH (UPDLOCK, HOLDLOCK) WHERE code = ?`,
    [normalized]
  );
  if (!couponRows.length) throw fail('This coupon code was not found.', 422);
  const coupon = couponRows[0];
  const [customerUses] = await connection.execute(
    `SELECT COUNT(*) AS used_count FROM coupon_redemptions
     WHERE coupon_id = ? AND customer_id = ? AND redemption_status = 'Applied'`,
    [coupon.coupon_id, customerId]
  );
  const applied = validateCoupon(coupon, {
    subtotal,
    totalUsageCount: Number(coupon.usage_count || 0),
    customerUsageCount: Number(customerUses[0]?.used_count || 0)
  });
  return { coupon: { ...coupon, coupon_id: applied.couponId }, discountAmount: applied.discountAmount };
}

async function loadCheckoutLines(connection, customerId, lock = false) {
  const lockClause = lock ? ' WITH (UPDLOCK, HOLDLOCK)' : '';
  const [cartRows] = await connection.execute(
    `SELECT TOP (1) cart_id FROM carts${lockClause}
     WHERE customer_id = ? AND cart_status = 'Active' ORDER BY cart_id DESC`,
    [customerId]
  );
  if (!cartRows.length) throw fail('Your cart is empty. Add a product before checkout.', 409);
  const cartId = Number(cartRows[0].cart_id);
  const [lines] = await connection.execute(
    `SELECT ci.cart_item_id, ci.product_id, ci.variant_id, ci.quantity,
            p.product_name, p.product_status, p.deleted_at,
            v.variant_name, v.variant_sku, v.price AS unit_price, v.stock_quantity,
            v.is_active AS variant_active
     FROM cart_items ci${lock ? ' WITH (UPDLOCK, HOLDLOCK)' : ''}
     JOIN products p${lock ? ' WITH (UPDLOCK, ROWLOCK)' : ''} ON p.product_id = ci.product_id
     JOIN product_variants v${lock ? ' WITH (UPDLOCK, ROWLOCK)' : ''}
       ON v.variant_id = ci.variant_id AND v.product_id = ci.product_id
     WHERE ci.cart_id = ? ORDER BY ci.cart_item_id`,
    [cartId]
  );
  if (!lines.length) throw fail('Your cart is empty. Add a product before checkout.', 409);
  for (const line of lines) {
    if (line.deleted_at || line.product_status !== 'Active' || !line.variant_active) {
      throw fail(`${line.product_name} is no longer available. Remove it from your cart and try again.`, 409);
    }
    if (Number(line.quantity) > Number(line.stock_quantity)) {
      throw fail(`Only ${Number(line.stock_quantity)} unit(s) of ${line.product_name} (${line.variant_name}) are currently available.`, 409);
    }
  }
  return { cartId, lines };
}

async function buildCheckoutQuote(connection, customerId, shippingMethodId, couponCode = '', lock = false) {
  const { cartId, lines } = await loadCheckoutLines(connection, customerId, lock);
  const [shippingRows] = await connection.execute(
    `SELECT shipping_method_id, method_name, fee, estimated_days
     FROM shipping_methods${lock ? ' WITH (UPDLOCK, HOLDLOCK)' : ''} WHERE shipping_method_id = ? AND is_active = 1`,
    [shippingMethodId]
  );
  if (!shippingRows.length) throw fail('Choose an available delivery method.', 409);
  const subtotal = lines.reduce((sum, line) => sum + Number(line.unit_price) * Number(line.quantity), 0);
  const couponQuote = await findCouponQuote(connection, customerId, couponCode, subtotal);
  const totals = calculateCheckoutTotals(lines, shippingRows[0].fee, couponQuote.discountAmount, configuredTaxRate());
  return { cartId, lines, shipping: shippingRows[0], coupon: couponQuote.coupon, totals };
}

router.get('/checkout', asyncHandler(async (req, res) => {
  const [addresses] = await pool.execute(
    `SELECT address_id, recipient_name, phone, city, area, street_address, postal_code, is_default
     FROM addresses WHERE customer_id = ? ORDER BY is_default DESC, address_id DESC`,
    [req.user.id]
  );
  const [shippingMethods] = await pool.execute(
    `SELECT shipping_method_id, method_name, fee, estimated_days
     FROM shipping_methods WHERE is_active = 1 ORDER BY fee ASC, method_name ASC`
  );
  const cart = await loadCustomerCart(req.user.id);
  res.set('Cache-Control', 'no-store, private');
  res.json({ addresses, shippingMethods, cart, taxRate: configuredTaxRate(), paymobAvailable: isPaymobConfigured(), demoCardPaymentAvailable: isSandboxCardPaymentEnabled() });
}));

router.post('/checkout/quote', asyncHandler(async (req, res) => {
  const shippingMethodId = positiveId(req.body?.shippingMethodId);
  if (!shippingMethodId) throw fail('Choose a delivery method.');
  const couponCode = normalizeCouponCode(req.body?.couponCode);
  const quote = await buildCheckoutQuote(pool, req.user.id, shippingMethodId, couponCode);
  res.set('Cache-Control', 'no-store, private');
  res.json({
    coupon: quote.coupon ? { code: quote.coupon.code, discountAmount: quote.totals.discountAmount } : null,
    taxRate: quote.totals.taxRate,
    totals: quote.totals,
    shippingMethod: { name: quote.shipping.method_name, estimatedDays: quote.shipping.estimated_days }
  });
}));

router.post('/orders', asyncHandler(async (req, res) => {
  const checkout = parseCheckoutRequest(req.body);
  const usePaymob = checkout.paymentMethod === PAYMOB_METHOD;
  const useSandboxCardPayment = checkout.paymentMethod === 'Sandbox Demo';
  if (usePaymob && !isPaymobConfigured()) throw fail('Paymob test mode is not configured on the server.', 503);
  if (useSandboxCardPayment && !isSandboxCardPaymentEnabled()) throw fail('Simulated card payment is available only when explicitly enabled in a non-production environment.', 503);
  const result = await inTransaction(async (connection) => {
    const [addressRows] = await connection.execute(
      `SELECT address_id FROM addresses WITH (UPDLOCK, HOLDLOCK)
       WHERE address_id = ? AND customer_id = ?`,
      [checkout.addressId, req.user.id]
    );
    if (!addressRows.length) throw fail('The selected delivery address does not belong to your account.', 404);

    const quote = await buildCheckoutQuote(connection, req.user.id, checkout.shippingMethodId, checkout.couponCode, true);
    const { cartId, lines, shipping, coupon, totals } = quote;

    const [orderInsert] = await connection.execute(
      `INSERT INTO orders
         (customer_id, shipping_address_id, shipping_method_id, order_status, shipping_fee,
          subtotal_amount, coupon_id, discount_amount, tax_rate, tax_amount, total_amount)
       VALUES (?, ?, ?, 'Pending', ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, checkout.addressId, checkout.shippingMethodId, totals.shippingFee,
        totals.subtotal, coupon ? coupon.coupon_id : null, totals.discountAmount,
        totals.taxRate, totals.taxAmount, totals.total]
    );
    const orderId = Number(orderInsert.insertId);
    await connection.execute(
      `INSERT INTO order_status_history
         (order_id, previous_status, new_status, changed_by_admin_id, change_source)
       VALUES (?, NULL, 'Pending', NULL, 'Checkout')`,
      [orderId]
    );

    for (const line of lines) {
      const quantity = Number(line.quantity);
      const previousStock = Number(line.stock_quantity);
      const nextStock = previousStock - quantity;
      const [stockUpdate] = await connection.execute(
        `UPDATE product_variants SET stock_quantity = ?, updated_at = SYSDATETIME()
         WHERE variant_id = ? AND stock_quantity >= ?`,
        [nextStock, line.variant_id, quantity]
      );
      if (!stockUpdate.affectedRows) throw fail(`${line.product_name} inventory changed during checkout. Please retry.`, 409);

      await connection.execute(
        `INSERT INTO order_items
           (order_id, product_id, product_name_at_purchase, variant_id, variant_name_at_purchase,
            variant_sku_at_purchase, quantity, unit_price_at_purchase)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [orderId, line.product_id, line.product_name, line.variant_id, line.variant_name,
          line.variant_sku, quantity, Number(line.unit_price)]
      );
      await connection.execute(
        `INSERT INTO stock_movements
           (product_id, variant_id, admin_id, movement_type, quantity_change, previous_stock, new_stock, reason)
         VALUES (?, ?, NULL, 'Sale', ?, ?, ?, ?)`,
        [line.product_id, line.variant_id, -quantity, previousStock, nextStock, `Customer order #${orderId}`]
      );
    }

    const affectedProducts = [...new Set(lines.map((line) => Number(line.product_id)))];
    for (const productId of affectedProducts) {
      await connection.execute(
        `UPDATE products
         SET stock_quantity = COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = ? AND is_active = 1), 0),
             product_status = CASE
               WHEN product_status = 'Discontinued' THEN 'Discontinued'
               WHEN COALESCE((SELECT SUM(stock_quantity) FROM product_variants WHERE product_id = ? AND is_active = 1), 0) = 0 THEN 'Out of Stock'
               ELSE 'Active' END
         WHERE product_id = ?`,
        [productId, productId, productId]
      );
    }

    if (coupon) {
      const [couponUpdate] = await connection.execute(
        `UPDATE coupons SET usage_count = usage_count + 1, updated_at = SYSDATETIME()
         WHERE coupon_id = ? AND is_active = 1
           AND (usage_limit IS NULL OR usage_count < usage_limit)`,
        [coupon.coupon_id]
      );
      if (!couponUpdate.affectedRows) throw fail('This coupon has just reached its usage limit. Refresh checkout and try again.', 409);
      await connection.execute(
        `INSERT INTO coupon_redemptions (coupon_id, customer_id, order_id, discount_amount)
         VALUES (?, ?, ?, ?)`,
        [coupon.coupon_id, req.user.id, orderId, totals.discountAmount]
      );
    }

    const paymentStatus = useSandboxCardPayment ? 'Paid' : 'Pending';
    const paymentReference = useSandboxCardPayment ? `PF-DEMO-${orderId}-${randomUUID()}` : null;
    const [paymentInsert] = useSandboxCardPayment
      ? await connection.execute(
        `INSERT INTO payments (order_id, amount, payment_method, payment_status, transaction_ref, paid_at)
         VALUES (?, ?, ?, 'Paid', ?, SYSDATETIME())`,
        [orderId, totals.total, checkout.paymentMethod, paymentReference]
      )
      : await connection.execute(
        `INSERT INTO payments (order_id, amount, payment_method, payment_status)
         VALUES (?, ?, ?, ?)`,
        [orderId, totals.total, checkout.paymentMethod, paymentStatus]
      );
    const [customerRows] = await connection.execute('SELECT email FROM customers WHERE customer_id = ?', [req.user.id]);
    await connection.execute(
      `INSERT INTO order_notifications
         (order_id, customer_id, notification_type, channel, recipient, notification_status, subject, message)
       VALUES (?, ?, 'OrderConfirmation', 'SimulatedEmail', ?, 'Simulated', ?, ?)`,
      [orderId, req.user.id, customerRows[0]?.email || '', `PeakFit order PF-${String(orderId).padStart(6, '0')} confirmed`,
        `Your order has been placed. Total: EGP ${totals.total.toFixed(2)}. Current status: Pending.`]
    );

    await connection.execute('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
    await connection.execute(
      `UPDATE carts SET cart_status = 'Checked Out', updated_at = SYSDATETIME() WHERE cart_id = ?`,
      [cartId]
    );

    return {
      orderId, paymentId: Number(paymentInsert.insertId), orderStatus: 'Pending', paymentMethod: checkout.paymentMethod, paymentStatus,
      paymentReference,
      couponCode: coupon?.code || null, subtotal: totals.subtotal, discountAmount: totals.discountAmount,
      taxRate: totals.taxRate, taxAmount: totals.taxAmount, shippingFee: totals.shippingFee,
      total: totals.total, shippingMethod: shipping.method_name, estimatedDays: shipping.estimated_days,
      notification: 'Simulated order confirmation notification recorded.'
    };
  });

  let checkoutUrl = null;
  let paymentSetupFailed = false;
  if (usePaymob) {
    try {
      ({ checkoutUrl } = await createPaymobCheckout({ paymentId: result.paymentId, customerId: req.user.id, orderId: result.orderId }));
    } catch (error) {
      paymentSetupFailed = true;
      await pool.execute(
        "UPDATE payments SET payment_status = 'Failed' WHERE payment_id = ? AND payment_status = 'Pending'",
        [result.paymentId]
      );
      result.paymentStatus = 'Failed';
      if (process.env.NODE_ENV !== 'production') console.error('Paymob test checkout initialization failed:', error.message);
    }
  }
  res.status(201).json({ message: 'Your order has been placed successfully.', order: { ...result, checkoutUrl, paymentSetupFailed } });
}));

// Customer order history is scoped to the authenticated customer ID. An order
// number is never treated as an authorization secret by itself.
router.get('/orders', asyncHandler(async (req, res) => {
  const page = integer(req.query.page, { min: 1, max: 100000 }) || 1;
  const limit = Math.min(20, integer(req.query.limit, { min: 1, max: 20 }) || 10);
  const offset = (page - 1) * limit;
  const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM orders WHERE customer_id = ?', [req.user.id]);
  const [rows] = await pool.execute(
    `SELECT o.order_id, o.order_date, o.order_status, o.shipping_fee,
            COALESCE(o.subtotal_amount, item_totals.subtotal, 0) AS subtotal,
            o.discount_amount, o.tax_rate, o.tax_amount,
            COALESCE(NULLIF(o.total_amount, 0), item_totals.subtotal + o.shipping_fee) AS total,
            c.code AS coupon_code, sm.method_name AS shipping_method, sm.estimated_days,
            item_totals.item_count, latest_payment.payment_method,
            COALESCE(latest_payment.payment_status, 'Unpaid') AS payment_status,
            latest_status.changed_at AS status_updated_at
     FROM orders o
     JOIN shipping_methods sm ON sm.shipping_method_id = o.shipping_method_id
     LEFT JOIN coupons c ON c.coupon_id = o.coupon_id
     OUTER APPLY (
       SELECT COALESCE(SUM(oi.quantity * oi.unit_price_at_purchase), 0) AS subtotal,
              COALESCE(SUM(oi.quantity), 0) AS item_count
       FROM order_items oi WHERE oi.order_id = o.order_id
     ) item_totals
     OUTER APPLY (
       SELECT TOP (1) p.payment_method, p.payment_status
       FROM payments p WHERE p.order_id = o.order_id ORDER BY p.created_at DESC, p.payment_id DESC
     ) latest_payment
     OUTER APPLY (
       SELECT TOP (1) h.changed_at FROM order_status_history h
       WHERE h.order_id = o.order_id ORDER BY h.changed_at DESC, h.status_history_id DESC
     ) latest_status
     WHERE o.customer_id = ?
     ORDER BY o.order_date DESC, o.order_id DESC OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`,
    [req.user.id, offset, limit]
  );
  const total = Number(countRows[0]?.total || 0);
  res.set('Cache-Control', 'no-store, private');
  res.json({
    data: rows.map((row) => ({ ...row, subtotal: Number(row.subtotal), discount_amount: Number(row.discount_amount || 0),
      tax_rate: Number(row.tax_rate || 0), tax_amount: Number(row.tax_amount || 0), shipping_fee: Number(row.shipping_fee),
      total: Number(row.total), item_count: Number(row.item_count || 0), can_cancel: ['Pending', 'Processing'].includes(row.order_status) })),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
  });
}));

router.get('/orders/:id', asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store, private');
  const orderId = positiveId(req.params.id);
  if (!orderId) throw fail('Invalid order number.');
  const [orderRows] = await pool.execute(
    `SELECT o.order_id, o.order_date, o.order_status, o.shipping_fee,
            COALESCE(o.subtotal_amount, item_totals.subtotal, 0) AS subtotal,
            o.discount_amount, o.tax_rate, o.tax_amount,
            COALESCE(NULLIF(o.total_amount, 0), item_totals.subtotal + o.shipping_fee) AS total,
            cp.code AS coupon_code, sm.method_name AS shipping_method, sm.estimated_days,
            a.recipient_name, a.phone AS shipping_phone, a.city, a.area, a.street_address, a.postal_code,
            COALESCE(latest_payment.payment_method, 'Unknown') AS payment_method,
            COALESCE(latest_payment.payment_status, 'Unpaid') AS payment_status,
            latest_payment.transaction_ref, latest_payment.amount AS payment_amount
     FROM orders o
     JOIN addresses a ON a.address_id = o.shipping_address_id AND a.customer_id = o.customer_id
     JOIN shipping_methods sm ON sm.shipping_method_id = o.shipping_method_id
     LEFT JOIN coupons cp ON cp.coupon_id = o.coupon_id
     OUTER APPLY (SELECT SUM(oi.quantity * oi.unit_price_at_purchase) AS subtotal FROM order_items oi WHERE oi.order_id = o.order_id) item_totals
     OUTER APPLY (
       SELECT TOP (1) p.payment_method, p.payment_status, p.transaction_ref, p.amount
       FROM payments p WHERE p.order_id = o.order_id ORDER BY p.created_at DESC, p.payment_id DESC
     ) latest_payment
     WHERE o.order_id = ? AND o.customer_id = ?`,
    [orderId, req.user.id]
  );
  if (!orderRows.length) throw fail('Order not found.', 404);
  const [items] = await pool.execute(
    `SELECT oi.order_item_id, oi.product_id, oi.product_name_at_purchase AS product_name,
            oi.variant_sku_at_purchase AS sku, oi.variant_name_at_purchase, oi.variant_sku_at_purchase,
            oi.quantity, oi.unit_price_at_purchase, oi.quantity * oi.unit_price_at_purchase AS line_total
     FROM order_items oi JOIN products p ON p.product_id = oi.product_id
     WHERE oi.order_id = ? ORDER BY oi.order_item_id`, [orderId]
  );
  const [statusHistory] = await pool.execute(
    `SELECT status_history_id, previous_status, new_status, changed_at,
            CASE change_source WHEN 'Checkout' THEN 'Order placed' WHEN 'Admin' THEN 'PeakFit team'
                               WHEN 'Customer' THEN 'Customer' ELSE 'Order record' END AS updated_by
     FROM order_status_history WHERE order_id = ? ORDER BY changed_at ASC, status_history_id ASC`, [orderId]
  );
  const order = orderRows[0];
  res.json({ order: { ...order, subtotal: Number(order.subtotal), discount_amount: Number(order.discount_amount || 0),
      tax_rate: Number(order.tax_rate || 0), tax_amount: Number(order.tax_amount || 0), shipping_fee: Number(order.shipping_fee),
      total: Number(order.total), can_cancel: ['Pending', 'Processing'].includes(order.order_status) }, items, statusHistory });
}));

router.post('/orders/:id/cancel', asyncHandler(async (req, res) => {
  const orderId = positiveId(req.params.id);
  if (!orderId) throw fail('Invalid order number.');
  const update = await inTransaction((connection) => applyCancellation(connection, {
    orderId, nextStatus: 'Cancelled', source: 'Customer', customerId: req.user.id
  }));
  res.json({ message: update.changed ? 'Your order was cancelled and the reserved stock was restored.' : 'This order is already cancelled.',
    orderId, orderStatus: update.orderStatus, changed: update.changed });
}));

router.get('/products/:id/review-eligibility', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  if (!productId) throw fail('Invalid product id.');
  const [purchaseRows] = await pool.execute(
    `SELECT TOP (1) o.order_id FROM orders o
     JOIN order_items oi ON oi.order_id = o.order_id
     WHERE o.customer_id = ? AND oi.product_id = ? AND o.order_status = 'Delivered'
     ORDER BY o.order_date DESC, o.order_id DESC`,
    [req.user.id, productId]
  );
  const [reviewRows] = await pool.execute(
    `SELECT review_id, rating, review_text, review_date FROM reviews
     WHERE customer_id = ? AND product_id = ? AND is_verified_purchase = 1`,
    [req.user.id, productId]
  );
  res.set('Cache-Control', 'no-store, private');
  res.json({ canReview: purchaseRows.length > 0, alreadyReviewed: reviewRows.length > 0,
    review: reviewRows[0] || null, eligibleOrderId: purchaseRows[0]?.order_id || null });
}));

router.post('/products/:id/reviews', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  const rating = integer(req.body?.rating, { min: 1, max: 5 });
  const reviewText = cleanString(req.body?.reviewText, 2000) || null;
  if (!productId) throw fail('Invalid product id.');
  if (!rating) throw fail('Choose a rating from 1 to 5.');
  const review = await inTransaction(async (connection) => {
    const [purchaseRows] = await connection.execute(
      `SELECT TOP (1) o.order_id FROM orders o WITH (UPDLOCK, HOLDLOCK)
       JOIN order_items oi ON oi.order_id = o.order_id
       WHERE o.customer_id = ? AND oi.product_id = ? AND o.order_status = 'Delivered'
       ORDER BY o.order_date DESC, o.order_id DESC`,
      [req.user.id, productId]
    );
    if (!purchaseRows.length) throw fail('Only customers who received this product can submit a review.', 403);
    const orderId = Number(purchaseRows[0].order_id);
    const [existing] = await connection.execute(
      'SELECT review_id FROM reviews WITH (UPDLOCK, HOLDLOCK) WHERE customer_id = ? AND product_id = ?',
      [req.user.id, productId]
    );
    if (existing.length) {
      await connection.execute(
        `UPDATE reviews SET rating = ?, review_text = ?, review_date = SYSDATETIME(),
         order_id = ?, is_verified_purchase = 1 WHERE review_id = ?`,
        [rating, reviewText, orderId, existing[0].review_id]
      );
      return { reviewId: Number(existing[0].review_id), updated: true };
    }
    const [inserted] = await connection.execute(
      `INSERT INTO reviews (customer_id, product_id, rating, review_text, order_id, is_verified_purchase)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [req.user.id, productId, rating, reviewText, orderId]
    );
    return { reviewId: Number(inserted.insertId), updated: false };
  });
  res.status(review.updated ? 200 : 201).json({ message: review.updated ? 'Your verified review was updated.' : 'Your verified review was submitted.', review });
}));

router.get('/profile', asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    'SELECT customer_id, full_name, email, phone, created_at FROM customers WHERE customer_id = ?',
    [req.user.id]
  );
  if (!rows.length) throw fail('Customer account not found.', 404);
  res.json({ profile: rows[0] });
}));

router.patch('/profile', asyncHandler(async (req, res) => {
  const fullName = requireText(req.body.fullName, 'Full name', 100, 2);
  const normalizedEmail = email(req.body.email);
  const phone = cleanString(req.body.phone, 20) || null;
  if (!normalizedEmail) throw fail('Enter a valid email address.');

  const [duplicates] = await pool.execute(
    `SELECT email FROM customers WHERE email = ? AND customer_id <> ?
     UNION SELECT email FROM admins WHERE email = ?`,
    [normalizedEmail, req.user.id, normalizedEmail]
  );
  if (duplicates.length) throw fail('That email address is already used by another account.', 409);
  await pool.execute(
    'UPDATE customers SET full_name = ?, email = ?, phone = ? WHERE customer_id = ?',
    [fullName, normalizedEmail, phone, req.user.id]
  );
  res.json({ message: 'Your profile has been updated.', profile: { full_name: fullName, email: normalizedEmail, phone } });
}));

router.post('/change-password', asyncHandler(async (req, res) => {
  const currentPassword = req.body.currentPassword;
  const newPassword = req.body.newPassword;
  if (typeof currentPassword !== 'string' || !currentPassword) throw fail('Enter your current password.');
  validatePassword(newPassword, 'New password');
  const [rows] = await pool.execute('SELECT password_hash FROM customers WHERE customer_id = ?', [req.user.id]);
  if (!rows.length || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    throw fail('Your current password is incorrect.', 401);
  }
  const newHash = await bcrypt.hash(newPassword, 12);
  await pool.execute('UPDATE customers SET password_hash = ?, auth_version = auth_version + 1 WHERE customer_id = ?', [newHash, req.user.id]);
  res.clearCookie('peakfit_customer_access', { httpOnly: true, secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
  res.clearCookie('peakfit_access', { httpOnly: true, secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
  res.json({ message: 'Password changed successfully. Please sign in again.' });
}));

function addressInput(body) {
  const result = {
    recipientName: requireText(body.recipientName, 'Recipient name', 100, 2),
    phone: requireText(body.phone, 'Phone number', 20, 7),
    city: requireText(body.city, 'City', 80),
    area: requireText(body.area, 'Area', 80),
    streetAddress: requireText(body.streetAddress, 'Street address', 200),
    postalCode: cleanString(body.postalCode, 15) || null,
    isDefault: body.isDefault === true || body.isDefault === 'true'
  };
  if (body.isDefault !== undefined && ![true, false, 'true', 'false'].includes(body.isDefault)) {
    throw fail('Choose a valid default-address value.');
  }
  return result;
}

router.get('/addresses', asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT address_id, recipient_name, phone, city, area, street_address, postal_code, is_default
     FROM addresses WHERE customer_id = ? ORDER BY is_default DESC, address_id DESC`,
    [req.user.id]
  );
  res.json({ addresses: rows });
}));

router.post('/addresses', asyncHandler(async (req, res) => {
  const address = addressInput(req.body);
  const addressId = await inTransaction(async (connection) => {
    const [countRows] = await connection.execute('SELECT COUNT(*) AS total FROM addresses WHERE customer_id = ?', [req.user.id]);
    const makeDefault = address.isDefault || Number(countRows[0].total) === 0;
    if (makeDefault) await connection.execute('UPDATE addresses SET is_default = 0 WHERE customer_id = ?', [req.user.id]);
    const [result] = await connection.execute(
      `INSERT INTO addresses (customer_id, recipient_name, phone, city, area, street_address, postal_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, address.recipientName, address.phone, address.city, address.area, address.streetAddress, address.postalCode, makeDefault]
    );
    return result.insertId;
  });
  res.status(201).json({ message: 'Address added.', addressId });
}));

router.patch('/addresses/:id', asyncHandler(async (req, res) => {
  const addressId = positiveId(req.params.id);
  if (!addressId) throw fail('Invalid address id.');
  const address = addressInput(req.body);
  await inTransaction(async (connection) => {
    const [owned] = await connection.execute(
      'SELECT address_id FROM addresses WITH (UPDLOCK, ROWLOCK) WHERE address_id = ? AND customer_id = ?',
      [addressId, req.user.id]
    );
    if (!owned.length) throw fail('Address not found.', 404);
    const [usedByOrders] = await connection.execute(
      'SELECT TOP (1) order_id FROM orders WITH (UPDLOCK, HOLDLOCK) WHERE shipping_address_id = ? AND customer_id = ?',
      [addressId, req.user.id]
    );
    if (usedByOrders.length) {
      throw fail('This address is linked to an existing order and cannot be edited. Add a new address to preserve your order history.', 409);
    }
    if (address.isDefault) await connection.execute('UPDATE addresses SET is_default = 0 WHERE customer_id = ?', [req.user.id]);
    await connection.execute(
      `UPDATE addresses SET recipient_name = ?, phone = ?, city = ?, area = ?, street_address = ?, postal_code = ?,
       is_default = ? WHERE address_id = ? AND customer_id = ?`,
      [address.recipientName, address.phone, address.city, address.area, address.streetAddress, address.postalCode,
        address.isDefault, addressId, req.user.id]
    );
  });
  res.json({ message: 'Address updated.' });
}));

router.patch('/addresses/:id/default', asyncHandler(async (req, res) => {
  const addressId = positiveId(req.params.id);
  if (!addressId) throw fail('Invalid address id.');
  await inTransaction(async (connection) => {
    const [owned] = await connection.execute(
      'SELECT address_id FROM addresses WITH (UPDLOCK, ROWLOCK) WHERE address_id = ? AND customer_id = ?',
      [addressId, req.user.id]
    );
    if (!owned.length) throw fail('Address not found.', 404);
    await connection.execute('UPDATE addresses SET is_default = 0 WHERE customer_id = ?', [req.user.id]);
    await connection.execute('UPDATE addresses SET is_default = 1 WHERE address_id = ? AND customer_id = ?', [addressId, req.user.id]);
  });
  res.json({ message: 'Default address updated.' });
}));

router.delete('/addresses/:id', asyncHandler(async (req, res) => {
  const addressId = positiveId(req.params.id);
  if (!addressId) throw fail('Invalid address id.');
  await inTransaction(async (connection) => {
    const [owned] = await connection.execute(
      'SELECT address_id, is_default FROM addresses WITH (UPDLOCK, ROWLOCK) WHERE address_id = ? AND customer_id = ?',
      [addressId, req.user.id]
    );
    if (!owned.length) throw fail('Address not found.', 404);
    const [usedByOrders] = await connection.execute(
      'SELECT TOP (1) order_id FROM orders WITH (UPDLOCK, HOLDLOCK) WHERE shipping_address_id = ? AND customer_id = ?',
      [addressId, req.user.id]
    );
    if (usedByOrders.length) {
      throw fail('This address is linked to an existing order and cannot be deleted.', 409);
    }
    await connection.execute('DELETE FROM addresses WHERE address_id = ? AND customer_id = ?', [addressId, req.user.id]);
    if (owned[0].is_default) {
      const [next] = await connection.execute(
        'SELECT TOP (1) address_id FROM addresses WHERE customer_id = ? ORDER BY address_id DESC', [req.user.id]
      );
      if (next.length) await connection.execute('UPDATE addresses SET is_default = 1 WHERE address_id = ?', [next[0].address_id]);
    }
  });
  res.json({ message: 'Address deleted.' });
}));

module.exports = { router };




