const { randomUUID } = require('node:crypto');
const { canTransitionOrderStatus } = require('./order-workflow');
const { fail } = require('./validation');


function requiresVerifiedProviderRefund(payment) {
  return Boolean(payment)
    && String(payment.payment_method) === 'Paymob Test'
    && String(payment.payment_status) === 'Paid';
}
function isSandboxPaymentRefundable(payment) {
  return Boolean(payment)
    && String(payment.payment_method) === 'Sandbox Demo'
    && String(payment.payment_status) === 'Paid';
}

async function recordSandboxRefund(connection, orderId) {
  const [payments] = await connection.execute(
    `SELECT TOP (1) payment_id, amount, payment_method, payment_status
     FROM payments WITH (UPDLOCK, HOLDLOCK)
     WHERE order_id = ? ORDER BY created_at DESC, payment_id DESC`,
    [orderId]
  );
  const payment = payments[0];
  if (!isSandboxPaymentRefundable(payment)) return false;
  const reference = `PF-DEMO-REFUND-${orderId}-${randomUUID().slice(0, 8).toUpperCase()}`;
  await connection.execute(
    `INSERT INTO payments (order_id, amount, payment_method, payment_status, transaction_ref, paid_at)
     VALUES (?, ?, 'Sandbox Demo', 'Refunded', ?, NULL)`,
    [orderId, Number(payment.amount), reference]
  );
  return true;
}

async function reverseCouponRedemption(connection, orderId) {
  const [redemptions] = await connection.execute(
    `SELECT redemption_id, coupon_id FROM coupon_redemptions WITH (UPDLOCK, HOLDLOCK)
     WHERE order_id = ? AND redemption_status = 'Applied'`,
    [orderId]
  );
  if (!redemptions.length) return false;
  await connection.execute(
    `UPDATE coupon_redemptions SET redemption_status = 'Reversed', reversed_at = SYSDATETIME()
     WHERE redemption_id = ? AND redemption_status = 'Applied'`,
    [redemptions[0].redemption_id]
  );
  await connection.execute(
    'UPDATE coupons SET usage_count = CASE WHEN usage_count > 0 THEN usage_count - 1 ELSE 0 END, updated_at = SYSDATETIME() WHERE coupon_id = ?',
    [redemptions[0].coupon_id]
  );
  return true;
}

async function restoreOrderStock(connection, orderId, adminId = null) {
  const [items] = await connection.execute(
    `SELECT order_item_id, product_id, variant_id, quantity
     FROM order_items WITH (UPDLOCK, HOLDLOCK) WHERE order_id = ? ORDER BY order_item_id`,
    [orderId]
  );
  if (!items.length) throw fail('The order has no line items to restock.', 409);

  const affectedProducts = new Set();
  for (const item of items) {
    const [variantRows] = await connection.execute(
      `SELECT variant_id, product_id, stock_quantity FROM product_variants WITH (UPDLOCK, HOLDLOCK)
       WHERE variant_id = ? AND product_id = ?`,
      [item.variant_id, item.product_id]
    );
    if (!variantRows.length) throw fail('A purchased product option could not be found; cancellation was rolled back.', 409);
    const previousStock = Number(variantRows[0].stock_quantity);
    const quantity = Number(item.quantity);
    const newStock = previousStock + quantity;
    if (!Number.isSafeInteger(newStock) || newStock > 1000000) throw fail('Restocking this order would exceed the supported inventory limit.', 409);

    await connection.execute(
      'UPDATE product_variants SET stock_quantity = ?, updated_at = SYSDATETIME() WHERE variant_id = ?',
      [newStock, item.variant_id]
    );
    await connection.execute(
      `INSERT INTO stock_movements
         (product_id, variant_id, admin_id, movement_type, quantity_change, previous_stock, new_stock, reason)
       VALUES (?, ?, ?, 'Return', ?, ?, ?, ?)`,
      [item.product_id, item.variant_id, adminId, quantity, previousStock, newStock, `Restock after cancellation of order #${orderId}`]
    );
    affectedProducts.add(Number(item.product_id));
  }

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
}

async function applyCancellation(connection, { orderId, nextStatus = 'Cancelled', source = 'Admin', adminId = null, customerId = null }) {
  const whereCustomer = customerId ? ' AND customer_id = ?' : '';
  const params = customerId ? [orderId, customerId] : [orderId];
  const [orders] = await connection.execute(
    `SELECT order_id, customer_id, order_status FROM orders WITH (UPDLOCK, HOLDLOCK)
     WHERE order_id = ?${whereCustomer}`,
    params
  );
  if (!orders.length) throw fail('Order not found.', 404);
  const current = orders[0].order_status;
  if (current === nextStatus) return { changed: false, previousStatus: current, orderStatus: current };
  if (!canTransitionOrderStatus(current, nextStatus)) throw fail(`Order cannot move from ${current} to ${nextStatus}.`, 409);

  if (nextStatus === 'Cancelled') {
    const [latestPayments] = await connection.execute(
      `SELECT TOP (1) payment_method, payment_status FROM payments WITH (UPDLOCK, HOLDLOCK)
       WHERE order_id = ? ORDER BY created_at DESC, payment_id DESC`,
      [orderId]
    );
    if (requiresVerifiedProviderRefund(latestPayments[0])) {
      throw fail('Issue a full refund in the Paymob test dashboard and wait for its signed callback before cancelling this paid online order.', 409);
    }
    await restoreOrderStock(connection, orderId, adminId);
    await reverseCouponRedemption(connection, orderId);
    // Only legacy Sandbox Demo payments are auto-refunded here. Real gateway
    // refunds require Section 10 provider verification and must not be faked.
    await recordSandboxRefund(connection, orderId);
  }
  await connection.execute('UPDATE orders SET order_status = ? WHERE order_id = ?', [nextStatus, orderId]);
  await connection.execute(
    `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by_admin_id, change_source)
     VALUES (?, ?, ?, ?, ?)`,
    [orderId, current, nextStatus, adminId, source]
  );
  await connection.execute(
    `INSERT INTO order_notifications (order_id, customer_id, notification_type, channel, recipient, subject, message, notification_status)
     SELECT o.order_id, o.customer_id, 'OrderStatusUpdate', 'InApp', c.email,
            ?, ?, 'Simulated'
     FROM orders o JOIN customers c ON c.customer_id = o.customer_id WHERE o.order_id = ?`,
    [`Order ${orderId} status updated`, `Your order status changed from ${current} to ${nextStatus}.`, orderId]
  );
  return { changed: true, previousStatus: current, orderStatus: nextStatus };
}

module.exports = { requiresVerifiedProviderRefund, isSandboxPaymentRefundable, recordSandboxRefund, restoreOrderStock, reverseCouponRedemption, applyCancellation };


