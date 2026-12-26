const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { pool, inTransaction } = require('./db');
const { asyncHandler, pagination } = require('./http');
const { cleanString, positiveId, integer, money, requireText, validateVariant, fail } = require('./validation');
const { ORDER_STATUSES, canTransitionOrderStatus, nextOrderStatuses } = require('./order-workflow');
const { authorizeAdminRequest, hasPermissions } = require('./admin-permissions');
const rateLimit = require('express-rate-limit');
const { applyCancellation } = require('./order-operations');

const router = express.Router();
router.use(authorizeAdminRequest); // Deny unknown or unauthorized admin routes by default.
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ipv6Subnet: 56,
  message: { error: 'Too many image upload requests. Please wait before trying again.' }
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 8, fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) return callback(fail('Only JPEG, PNG and WebP images are allowed.'), false);
    callback(null, true);
  }
});
const uploadDirectory = path.resolve(__dirname, '../storage/products');
const allowedStatuses = new Set(['Active', 'Out of Stock', 'Discontinued']);

function productInput(body) {
  const sku = requireText(body.sku, 'Product SKU', 40, 2).toUpperCase();
  const productName = requireText(body.productName || body.name, 'Product name', 120, 2);
  const categoryId = positiveId(body.categoryId || body.category_id);
  if (!categoryId) throw fail('Choose a valid product category.');
  const brand = requireText(body.brand, 'Brand', 80);
  const description = cleanString(body.description, 5000) || null;
  const threshold = integer(body.lowStockThreshold ?? body.low_stock_threshold ?? 5, { min: 0, max: 1000000 });
  if (threshold === null) throw fail('Low-stock threshold must be a non-negative whole number.');
  const status = cleanString(body.productStatus || body.status || 'Active', 20);
  if (!allowedStatuses.has(status)) throw fail('Choose a valid product status.');
  if (!Array.isArray(body.variants) || body.variants.length < 1 || body.variants.length > 30) {
    throw fail('Add at least one product variant (maximum 30).');
  }
  const variants = body.variants.map(validateVariant);
  const names = variants.map((item) => item.name.toLowerCase());
  if (new Set(names).size !== names.length) throw fail('Variant names must be unique within a product.');
  return {
    sku, productName, categoryId, brand, description, threshold,
    status, variants
  };
}
function normalizedVariantSku(productSku, variant, index) {
  const supplied = cleanString(variant.sku, 60);
  if (supplied) return supplied.toUpperCase();
  const suffix = variant.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 22) || String(index + 1);
  return `${productSku}-${suffix}`.slice(0, 60);
}
async function ensureActiveCategory(connection, categoryId) {
  const [rows] = await connection.execute('SELECT category_id FROM categories WHERE category_id = ? AND is_active = 1', [categoryId]);
  if (!rows.length) throw fail('The selected category is unavailable.', 400);
}
async function validateCategory(connection, categoryId, currentId = null) {
  await ensureActiveCategory(connection, categoryId);
  if (currentId) {
    const [rows] = await connection.execute(
      `WITH category_tree AS (
         SELECT category_id FROM categories WHERE category_id = ?
         UNION ALL
         SELECT c.category_id FROM categories c JOIN category_tree t ON c.parent_category_id = t.category_id
       ) SELECT category_id FROM category_tree WHERE category_id = ?`,
      [currentId, categoryId]
    );
    if (rows.length) throw fail('A category cannot be moved under itself or one of its sub-categories.');
  }
}

router.get('/dashboard', asyncHandler(async (_req, res) => {
  const [orderRows] = await pool.execute('SELECT COUNT(*) AS total_orders FROM orders');
  const [revenueRows] = await pool.execute(
    `SELECT COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN amount WHEN payment_status = 'Refunded' THEN -amount ELSE 0 END), 0) AS revenue FROM payments`
  );
  const [customerRows] = await pool.execute('SELECT COUNT(*) AS total_customers FROM customers WHERE is_active = 1');
  const [lowRows] = await pool.execute(
    `SELECT COUNT(*) AS low_stock_items FROM products
     WHERE deleted_at IS NULL AND product_status <> 'Discontinued' AND stock_quantity <= low_stock_threshold`
  );
  const [recent] = await pool.execute(
    `SELECT p.product_id, p.product_name, p.sku, p.stock_quantity, p.low_stock_threshold, c.category_name
     FROM products p JOIN categories c ON c.category_id = p.category_id
     WHERE p.deleted_at IS NULL AND p.product_status <> 'Discontinued'
       AND p.stock_quantity <= p.low_stock_threshold
     ORDER BY p.stock_quantity ASC, p.product_name ASC OFFSET 0 ROWS FETCH NEXT 6 ROWS ONLY`
  );
  res.json({
    cards: {
      totalOrders: Number(orderRows[0].total_orders),
      revenue: Number(revenueRows[0].revenue),
      customers: Number(customerRows[0].total_customers),
      lowStock: Number(lowRows[0].low_stock_items)
    },
    lowStockProducts: recent
  });
}));

const { orderFilterParts } = require('./order-admin-filters');

const orderSummaryFrom = `
  FROM orders o
  JOIN customers c ON c.customer_id = o.customer_id
  JOIN addresses a ON a.address_id = o.shipping_address_id AND a.customer_id = o.customer_id
  JOIN shipping_methods sm ON sm.shipping_method_id = o.shipping_method_id
  OUTER APPLY (
    SELECT COALESCE(SUM(oi.quantity * oi.unit_price_at_purchase), 0) AS subtotal,
           COALESCE(SUM(oi.quantity), 0) AS item_quantity,
           COUNT(oi.order_item_id) AS line_count
    FROM order_items oi WHERE oi.order_id = o.order_id
  ) item_totals
`;
const latestPaymentApply = `
  OUTER APPLY (
    SELECT TOP (1) p.payment_id, p.amount, p.payment_method, p.payment_status,
           p.transaction_ref, p.paid_at, p.created_at
    FROM payments p WHERE p.order_id = o.order_id
    ORDER BY p.created_at DESC, p.payment_id DESC
  ) latest_payment
`;

router.get('/orders', asyncHandler(async (req, res) => {
  const { page, limit, offset } = pagination(req.query);
  const canViewPii = hasPermissions(req.user.adminRole, ['orders.pii.read']);
  const canViewFinancials = hasPermissions(req.user.adminRole, ['orders.financial.read']);
  const { where, params } = orderFilterParts(req.query, { canViewPii, canViewFinancials });
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM orders o JOIN customers c ON c.customer_id = o.customer_id ${where}`,
    params
  );
  const customerFields = canViewPii
    ? `c.full_name AS customer_name, c.email AS customer_email, a.city, a.area`
    : `CAST('Restricted by role' AS NVARCHAR(100)) AS customer_name,
       CAST(NULL AS NVARCHAR(150)) AS customer_email,
       CAST(NULL AS NVARCHAR(100)) AS city, CAST(NULL AS NVARCHAR(100)) AS area`;
  const financialFields = canViewFinancials
    ? `o.shipping_fee, o.subtotal_amount AS subtotal, o.discount_amount, o.tax_rate, o.tax_amount,
       o.total_amount, latest_payment.payment_method,
       COALESCE(latest_payment.payment_status, 'Unpaid') AS payment_status,
       latest_payment.amount AS latest_payment_amount`
    : `CAST(NULL AS DECIMAL(12,2)) AS shipping_fee,
       CAST(NULL AS DECIMAL(12,2)) AS subtotal, CAST(NULL AS DECIMAL(12,2)) AS discount_amount,
       CAST(NULL AS DECIMAL(7,6)) AS tax_rate, CAST(NULL AS DECIMAL(12,2)) AS tax_amount,
       CAST(NULL AS DECIMAL(12,2)) AS total_amount,
       CAST(NULL AS NVARCHAR(40)) AS payment_method,
       CAST(NULL AS NVARCHAR(20)) AS payment_status,
       CAST(NULL AS DECIMAL(12,2)) AS latest_payment_amount`;
  const [rows] = await pool.execute(
    `SELECT o.order_id, o.customer_id, ${customerFields},
            o.order_date, o.order_status, sm.method_name AS shipping_method,
            item_totals.item_quantity, item_totals.line_count, ${financialFields}
     ${orderSummaryFrom}
     ${canViewFinancials ? latestPaymentApply : ''}
     ${where}
     ORDER BY o.order_date DESC, o.order_id DESC OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`,
    [...params, offset, limit]
  );
  const total = Number(countRows[0]?.total || 0);
  res.set('Cache-Control', 'no-store, private');
  res.json({
    data: rows.map((row) => ({
      ...row,
      customer_phone: null,
      payment_method: canViewFinancials ? row.payment_method : null,
      payment_status: canViewFinancials ? row.payment_status : 'Restricted',
      latest_payment_amount: canViewFinancials ? row.latest_payment_amount : null,
      subtotal: canViewFinancials ? Number(row.subtotal) : null,
      shipping_fee: canViewFinancials ? Number(row.shipping_fee) : null,
      discount_amount: canViewFinancials ? Number(row.discount_amount || 0) : null,
      tax_rate: canViewFinancials ? Number(row.tax_rate || 0) : null,
      tax_amount: canViewFinancials ? Number(row.tax_amount || 0) : null,
      total_amount: canViewFinancials ? Number(row.total_amount || (Number(row.subtotal) + Number(row.shipping_fee))) : null
    })),
    permissions: { canViewPii, canViewFinancials },
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
  });
}));

router.get('/orders/:id', asyncHandler(async (req, res) => {
  const orderId = positiveId(req.params.id);
  if (!orderId) throw fail('Invalid order id.');
  const canViewPii = hasPermissions(req.user.adminRole, ['orders.pii.read']);
  const canViewFinancials = hasPermissions(req.user.adminRole, ['orders.financial.read']);
  const customerFields = canViewPii
    ? `c.full_name AS customer_name, c.email AS customer_email, c.phone AS customer_phone,
       a.recipient_name, a.phone AS shipping_phone, a.city, a.area, a.street_address, a.postal_code`
    : `CAST('Restricted by role' AS NVARCHAR(100)) AS customer_name,
       CAST(NULL AS NVARCHAR(150)) AS customer_email, CAST(NULL AS NVARCHAR(30)) AS customer_phone,
       CAST(NULL AS NVARCHAR(100)) AS recipient_name, CAST(NULL AS NVARCHAR(30)) AS shipping_phone,
       CAST(NULL AS NVARCHAR(100)) AS city, CAST(NULL AS NVARCHAR(100)) AS area,
       CAST(NULL AS NVARCHAR(255)) AS street_address, CAST(NULL AS NVARCHAR(20)) AS postal_code`;
  const financialFields = canViewFinancials
    ? `o.shipping_fee, o.subtotal_amount AS subtotal, o.discount_amount, o.tax_rate, o.tax_amount,
       o.total_amount, COALESCE(latest_payment.payment_status, 'Unpaid') AS payment_status,
       latest_payment.payment_method, latest_payment.transaction_ref,
       latest_payment.amount AS latest_payment_amount, latest_payment.paid_at,
       latest_payment.payment_id AS latest_payment_id`
    : `CAST(NULL AS DECIMAL(12,2)) AS shipping_fee, CAST(NULL AS DECIMAL(12,2)) AS subtotal,
       CAST(NULL AS DECIMAL(12,2)) AS discount_amount, CAST(NULL AS DECIMAL(7,6)) AS tax_rate,
       CAST(NULL AS DECIMAL(12,2)) AS tax_amount, CAST(NULL AS DECIMAL(12,2)) AS total_amount,
       CAST(NULL AS NVARCHAR(20)) AS payment_status, CAST(NULL AS NVARCHAR(40)) AS payment_method,
       CAST(NULL AS NVARCHAR(100)) AS transaction_ref, CAST(NULL AS DECIMAL(12,2)) AS latest_payment_amount,
       CAST(NULL AS DATETIME2) AS paid_at, CAST(NULL AS BIGINT) AS latest_payment_id`;
  const [orderRows] = await pool.execute(
    `SELECT o.order_id, o.customer_id, ${customerFields},
            o.order_date, o.order_status, sm.method_name AS shipping_method, sm.estimated_days,
            item_totals.item_quantity, item_totals.line_count, ${financialFields}
     ${orderSummaryFrom}
     ${canViewFinancials ? latestPaymentApply : ''}
     WHERE o.order_id = ?`,
    [orderId]
  );
  if (!orderRows.length) throw fail('Order not found.', 404);

  const itemPriceFields = canViewFinancials
    ? `oi.unit_price_at_purchase, (oi.quantity * oi.unit_price_at_purchase) AS line_total`
    : `CAST(NULL AS DECIMAL(12,2)) AS unit_price_at_purchase, CAST(NULL AS DECIMAL(12,2)) AS line_total`;
  const [items] = await pool.execute(
    `SELECT oi.order_item_id, oi.product_id, oi.product_name_at_purchase AS product_name,
            oi.variant_sku_at_purchase AS sku, oi.variant_id, oi.variant_name_at_purchase, oi.variant_sku_at_purchase, oi.quantity,
            ${itemPriceFields}
     FROM order_items oi JOIN products p ON p.product_id = oi.product_id
     WHERE oi.order_id = ? ORDER BY oi.order_item_id`,
    [orderId]
  );
  const [payments] = canViewFinancials
    ? await pool.execute(
      `SELECT payment_id, amount, payment_method, payment_status, transaction_ref, paid_at, created_at
       FROM payments WHERE order_id = ? ORDER BY created_at DESC, payment_id DESC`,
      [orderId]
    )
    : [[]];
  const [statusHistory] = await pool.execute(
    `SELECT h.status_history_id, h.previous_status, h.new_status, h.change_source, h.changed_at,
            a.full_name AS admin_name
     FROM order_status_history h
     LEFT JOIN admins a ON a.admin_id = h.changed_by_admin_id
     WHERE h.order_id = ?
     ORDER BY h.changed_at ASC, h.status_history_id ASC`,
    [orderId]
  );

  const order = orderRows[0];
  const safeOrder = {
    ...order,
    payment_method: canViewFinancials ? order.payment_method : null,
    payment_status: canViewFinancials ? order.payment_status : 'Restricted',
    transaction_ref: canViewFinancials ? order.transaction_ref : null,
    latest_payment_amount: canViewFinancials ? order.latest_payment_amount : null,
    paid_at: canViewFinancials ? order.paid_at : null,
    subtotal: canViewFinancials ? Number(order.subtotal) : null,
    shipping_fee: canViewFinancials ? Number(order.shipping_fee) : null,
    discount_amount: canViewFinancials ? Number(order.discount_amount || 0) : null,
    tax_rate: canViewFinancials ? Number(order.tax_rate || 0) : null,
    tax_amount: canViewFinancials ? Number(order.tax_amount || 0) : null,
    total_amount: canViewFinancials ? Number(order.total_amount || (Number(order.subtotal) + Number(order.shipping_fee))) : null
  };
  res.set('Cache-Control', 'no-store, private');
  res.json({
    order: safeOrder,
    items,
    payments,
    status_history: statusHistory.map((entry) => ({ ...entry, admin_name: entry.admin_name || (entry.change_source === 'Checkout' ? 'Customer checkout' : entry.change_source === 'Customer' ? 'Customer cancellation' : 'System') })),
    permissions: { canViewPii, canViewFinancials },
    allowed_next_statuses: nextOrderStatuses(order.order_status)
  });
}));

router.patch('/orders/:id/status', asyncHandler(async (req, res) => {
  const orderId = positiveId(req.params.id);
  const nextStatus = cleanString(req.body.status, 20);
  if (!orderId) throw fail('Invalid order id.');
  if (!ORDER_STATUSES.includes(nextStatus)) throw fail('Choose a valid order status.');

  const update = await inTransaction((connection) => applyCancellation(connection, {
    orderId, nextStatus, source: 'Admin', adminId: req.user.id
  }));
  const message = !update.changed
    ? `Order is already ${nextStatus}.`
    : nextStatus === 'Cancelled'
      ? 'Order cancelled. Inventory was restored and the coupon redemption was reversed.'
      : `Order status updated from ${update.previousStatus} to ${nextStatus}.`;
  res.json({ message, orderId, previousStatus: update.previousStatus, orderStatus: nextStatus, changed: update.changed });
}));

router.get('/products', asyncHandler(async (req, res) => {
  const { page, limit, offset } = pagination(req.query);
  const conditions = ['p.deleted_at IS NULL'];
  const params = [];
  const search = cleanString(req.query.q, 120);
  if (search) {
    conditions.push('(p.product_name LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  const categoryId = positiveId(req.query.categoryId);
  if (categoryId) { conditions.push('p.category_id = ?'); params.push(categoryId); }
  const status = cleanString(req.query.status, 20);
  if (allowedStatuses.has(status)) { conditions.push('p.product_status = ?'); params.push(status); }
  if (req.query.lowStock === '1') conditions.push('p.stock_quantity <= p.low_stock_threshold');
  const where = conditions.join(' AND ');
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM products p WHERE ${where}`, params
  );
  const sortMap = {
    name: 'p.product_name ASC', newest: 'p.product_id DESC',
    stock: 'p.stock_quantity ASC', price: 'p.price ASC'
  };
  const order = sortMap[cleanString(req.query.sort, 12)] || 'p.product_id DESC';
  const [rows] = await pool.execute(
    `SELECT p.product_id, p.sku, p.product_name, p.brand, p.price, p.stock_quantity,
            p.low_stock_threshold, p.product_status, p.category_id, c.category_name,
            (SELECT pi.image_path FROM product_images pi WHERE pi.product_id = p.product_id
             ORDER BY pi.is_main DESC, pi.sort_order ASC OFFSET 0 ROWS FETCH NEXT 1 ROWS ONLY) AS main_image,
            (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.product_id AND v.is_active = 1) AS variant_count
     FROM products p JOIN categories c ON c.category_id = p.category_id
     WHERE ${where} ORDER BY ${order} OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`,
    [...params, offset, limit]
  );
  res.json({ data: rows, pagination: { page, limit, total: Number(countRows[0].total), pages: Math.ceil(Number(countRows[0].total) / limit) } });
}));

async function getAdminProduct(productId) {
  const [rows] = await pool.execute(
    `SELECT p.*, c.category_name FROM products p JOIN categories c ON c.category_id = p.category_id
     WHERE p.product_id = ? AND p.deleted_at IS NULL`, [productId]
  );
  if (!rows.length) return null;
  const [variants] = await pool.execute(
    `SELECT variant_id, variant_name, size, color, variant_sku, price, stock_quantity, is_active
     FROM product_variants WHERE product_id = ? ORDER BY variant_id`, [productId]
  );
  const [images] = await pool.execute(
    `SELECT image_id, image_path, alt_text, is_main, sort_order FROM product_images
     WHERE product_id = ? ORDER BY is_main DESC, sort_order, image_id`, [productId]
  );
  return { ...rows[0], variants, images };
}

router.get('/products/:id', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  if (!productId) throw fail('Invalid product id.');
  const product = await getAdminProduct(productId);
  if (!product) throw fail('Product not found.', 404);
  res.json({ product });
}));

router.post('/products', asyncHandler(async (req, res) => {
  const input = productInput(req.body);
  const productId = await inTransaction(async (connection) => {
    await ensureActiveCategory(connection, input.categoryId);
    const totalStock = input.variants.reduce((sum, item) => sum + item.stock, 0);
    const basePrice = Math.min(...input.variants.map((item) => item.price));
    const status = input.status === 'Discontinued' ? 'Discontinued' : totalStock === 0 ? 'Out of Stock' : 'Active';
    const [inserted] = await connection.execute(
      `INSERT INTO products (category_id, sku, product_name, description, brand, price, stock_quantity,
       image_url, product_status, low_stock_threshold)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      [input.categoryId, input.sku, input.productName, input.description, input.brand, basePrice, totalStock, status, input.threshold]
    );
    for (let index = 0; index < input.variants.length; index += 1) {
      const variant = input.variants[index];
      const variantSku = normalizedVariantSku(input.sku, variant, index);
      const [variantInsert] = await connection.execute(
        `INSERT INTO product_variants (product_id, variant_name, size, color, variant_sku, price, stock_quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [inserted.insertId, variant.name, variant.size, variant.color, variantSku, variant.price, variant.stock]
      );
      if (variant.stock > 0) {
        await connection.execute(
          `INSERT INTO stock_movements (product_id, variant_id, admin_id, movement_type, quantity_change, previous_stock, new_stock, reason)
           VALUES (?, ?, ?, 'Initial', ?, 0, ?, 'Initial stock when product was created')`,
          [inserted.insertId, variantInsert.insertId, req.user.id, variant.stock, variant.stock]
        );
      }
    }
    return inserted.insertId;
  });
  res.status(201).json({ message: 'Product created.', productId });
}));

router.put('/products/:id', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  if (!productId) throw fail('Invalid product id.');
  const input = productInput(req.body);
  await inTransaction(async (connection) => {
    const [currentRows] = await connection.execute('SELECT product_id FROM products WITH (UPDLOCK, ROWLOCK) WHERE product_id = ? AND deleted_at IS NULL', [productId]);
    if (!currentRows.length) throw fail('Product not found.', 404);
    await validateCategory(connection, input.categoryId);
    const [existingVariants] = await connection.execute(
      'SELECT variant_id, variant_name, stock_quantity FROM product_variants WITH (UPDLOCK, ROWLOCK) WHERE product_id = ?', [productId]
    );
    const existingById = new Map(existingVariants.map((row) => [Number(row.variant_id), row]));
    const retained = new Set();
    for (let index = 0; index < input.variants.length; index += 1) {
      const variant = input.variants[index];
      const sku = normalizedVariantSku(input.sku, variant, index);
      if (variant.id) {
        const old = existingById.get(variant.id);
        if (!old) throw fail('One of the submitted variants does not belong to this product.');
        retained.add(variant.id);
        await connection.execute(
          `UPDATE product_variants SET variant_name = ?, size = ?, color = ?, variant_sku = ?, price = ?, stock_quantity = ?
           WHERE variant_id = ? AND product_id = ?`,
          [variant.name, variant.size, variant.color, sku, variant.price, variant.stock, variant.id, productId]
        );
        if (Number(old.stock_quantity) !== variant.stock) {
          await connection.execute(
            `INSERT INTO stock_movements (product_id, variant_id, admin_id, movement_type, quantity_change, previous_stock, new_stock, reason)
             VALUES (?, ?, ?, 'Adjustment', ?, ?, ?, 'Stock value updated from product editor')`,
            [productId, variant.id, req.user.id, variant.stock - Number(old.stock_quantity), old.stock_quantity, variant.stock]
          );
        }
      } else {
        const [inserted] = await connection.execute(
          `INSERT INTO product_variants (product_id, variant_name, size, color, variant_sku, price, stock_quantity)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [productId, variant.name, variant.size, variant.color, sku, variant.price, variant.stock]
        );
        if (variant.stock > 0) {
          await connection.execute(
            `INSERT INTO stock_movements (product_id, variant_id, admin_id, movement_type, quantity_change, previous_stock, new_stock, reason)
             VALUES (?, ?, ?, 'Initial', ?, 0, ?, 'New variant stock from product editor')`,
            [productId, inserted.insertId, req.user.id, variant.stock, variant.stock]
          );
        }
      }
    }
    for (const row of existingVariants) {
      if (!retained.has(Number(row.variant_id)) && !input.variants.some((item) => item.id === Number(row.variant_id))) {
        const previous = Number(row.stock_quantity);
        if (previous > 0) {
          await connection.execute(
            `INSERT INTO stock_movements (product_id, variant_id, admin_id, movement_type, quantity_change, previous_stock, new_stock, reason)
             VALUES (?, ?, ?, 'Adjustment', ?, ?, 0, 'Variant removed during product edit')`,
            [productId, row.variant_id, req.user.id, -previous, previous]
          );
        }
        await connection.execute('DELETE FROM product_variants WHERE variant_id = ? AND product_id = ?', [row.variant_id, productId]);
      }
    }
    const [aggregateRows] = await connection.execute(
      `SELECT COALESCE(SUM(stock_quantity), 0) AS total_stock, COALESCE(MIN(price), 0) AS base_price
       FROM product_variants WHERE product_id = ? AND is_active = 1`, [productId]
    );
    const totalStock = Number(aggregateRows[0].total_stock);
    const productStatus = input.status === 'Discontinued' ? 'Discontinued' : totalStock === 0 ? 'Out of Stock' : 'Active';
    await connection.execute(
      `UPDATE products SET category_id = ?, sku = ?, product_name = ?, description = ?, brand = ?, price = ?,
       stock_quantity = ?, product_status = ?, low_stock_threshold = ? WHERE product_id = ?`,
      [input.categoryId, input.sku, input.productName, input.description, input.brand,
        Number(aggregateRows[0].base_price), totalStock, productStatus, input.threshold, productId]
    );
  });
  res.json({ message: 'Product updated.' });
}));

router.delete('/products/:id', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  if (!productId) throw fail('Invalid product id.');
  const [rows] = await pool.execute('SELECT product_id FROM products WHERE product_id = ? AND deleted_at IS NULL', [productId]);
  if (!rows.length) throw fail('Product not found.', 404);
  // Soft delete is used for every product so order, review and audit references remain safe.
  await pool.execute(
    `UPDATE products SET deleted_at = SYSUTCDATETIME(), product_status = 'Discontinued' WHERE product_id = ?`, [productId]
  );
  res.json({ message: 'Product archived. Historical order references have been preserved.' });
}));

router.post('/products/:id/images', uploadLimiter, upload.array('images', 8), asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  if (!productId) throw fail('Invalid product id.');
  const files = req.files || [];
  if (!files.length) throw fail('Choose at least one image to upload.');
  const [products] = await pool.execute('SELECT product_id FROM products WHERE product_id = ? AND deleted_at IS NULL', [productId]);
  if (!products.length) throw fail('Product not found.', 404);
  await fs.mkdir(uploadDirectory, { recursive: true });
  const saved = [];
  try {
    for (const file of files) {
      let metadata;
      try { metadata = await sharp(file.buffer, { failOn: 'error' }).metadata(); }
      catch { throw fail('An uploaded file is not a valid image.'); }
      if (!['jpeg', 'png', 'webp'].includes(metadata.format)) throw fail('An uploaded file is not a valid JPEG, PNG or WebP image.');
      if (!metadata.width || !metadata.height || metadata.width < 300 || metadata.height < 300 || metadata.width > 6000 || metadata.height > 6000) {
        throw fail('Images must be at least 300 × 300 pixels and no larger than 6000 × 6000 pixels.');
      }
      const extension = metadata.format === 'jpeg' ? 'jpg' : metadata.format;
      const filename = `${randomUUID()}.${extension}`;
      const absolutePath = path.join(uploadDirectory, filename);
      await sharp(file.buffer).rotate().toFile(absolutePath);
      saved.push({ filename, absolutePath, path: `/uploads/products/${filename}`, alt: cleanString(req.body.altText, 255) || `PeakFit product ${productId} image` });
    }

    await inTransaction(async (connection) => {
      const [existing] = await connection.execute('SELECT COUNT(*) AS total FROM product_images WHERE product_id = ?', [productId]);
      const currentCount = Number(existing[0].total);
      const mainIndex = Number.parseInt(req.body.mainIndex, 10);
      const chosenMain = Number.isInteger(mainIndex) && mainIndex >= 0 && mainIndex < saved.length ? mainIndex : 0;
      for (let index = 0; index < saved.length; index += 1) {
        const item = saved[index];
        const isMain = currentCount === 0 ? index === chosenMain : req.body.setAsMain === 'true' && index === chosenMain;
        if (isMain) await connection.execute('UPDATE product_images SET is_main = 0 WHERE product_id = ?', [productId]);
        await connection.execute(
          `INSERT INTO product_images (product_id, image_path, alt_text, is_main, sort_order)
           VALUES (?, ?, ?, ?, ?)`,
          [productId, item.path, item.alt, isMain, currentCount + index + 1]
        );
        if (isMain) await connection.execute('UPDATE products SET image_url = ? WHERE product_id = ?', [item.path, productId]);
      }
    });
  } catch (error) {
    await Promise.all(saved.map((file) => fs.unlink(file.absolutePath).catch(() => {})));
    throw error;
  }
  res.status(201).json({ message: `${saved.length} image(s) uploaded.`, images: saved.map(({ filename, path: imagePath, alt }) => ({ filename, path: imagePath, alt })) });
}));

router.patch('/products/:id/images/:imageId/main', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  const imageId = positiveId(req.params.imageId);
  if (!productId || !imageId) throw fail('Invalid product or image id.');
  await inTransaction(async (connection) => {
    const [rows] = await connection.execute(
      'SELECT image_path FROM product_images WHERE image_id = ? AND product_id = ?', [imageId, productId]
    );
    if (!rows.length) throw fail('Image not found for this product.', 404);
    await connection.execute('UPDATE product_images SET is_main = 0 WHERE product_id = ?', [productId]);
    await connection.execute('UPDATE product_images SET is_main = 1 WHERE image_id = ?', [imageId]);
    await connection.execute('UPDATE products SET image_url = ? WHERE product_id = ?', [rows[0].image_path, productId]);
  });
  res.json({ message: 'Main product image updated.' });
}));

router.delete('/products/:id/images/:imageId', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  const imageId = positiveId(req.params.imageId);
  if (!productId || !imageId) throw fail('Invalid product or image id.');
  const removed = await inTransaction(async (connection) => {
    const [rows] = await connection.execute(
      'SELECT image_path, is_main FROM product_images WITH (UPDLOCK, ROWLOCK) WHERE image_id = ? AND product_id = ?', [imageId, productId]
    );
    if (!rows.length) throw fail('Image not found for this product.', 404);
    await connection.execute('DELETE FROM product_images WHERE image_id = ? AND product_id = ?', [imageId, productId]);
    if (rows[0].is_main) {
      const [next] = await connection.execute(
        'SELECT TOP (1) image_id, image_path FROM product_images WHERE product_id = ? ORDER BY sort_order, image_id', [productId]
      );
      if (next.length) {
        await connection.execute('UPDATE product_images SET is_main = 1 WHERE image_id = ?', [next[0].image_id]);
        await connection.execute('UPDATE products SET image_url = ? WHERE product_id = ?', [next[0].image_path, productId]);
      } else {
        await connection.execute('UPDATE products SET image_url = NULL WHERE product_id = ?', [productId]);
      }
    }
    return rows[0].image_path;
  });
  if (removed.startsWith('/uploads/products/')) {
    const filename = path.basename(removed);
    await fs.unlink(path.join(uploadDirectory, filename)).catch(() => {});
  }
  res.json({ message: 'Product image deleted.' });
}));

router.get('/categories', asyncHandler(async (_req, res) => {
  const [rows] = await pool.execute(
    `SELECT c.category_id, c.parent_category_id, c.category_name, c.description, c.is_active,
      parent.category_name AS parent_name,
      (SELECT COUNT(*) FROM products p WHERE p.category_id = c.category_id) AS product_count,
      (SELECT COUNT(*) FROM categories child WHERE child.parent_category_id = c.category_id) AS subcategory_count
     FROM categories c LEFT JOIN categories parent ON parent.category_id = c.parent_category_id
     ORDER BY CASE WHEN parent.category_name IS NULL THEN 0 ELSE 1 END, parent.category_name, c.category_name`
  );
  res.json({ categories: rows });
}));

function categoryInput(body) {
  const categoryName = requireText(body.categoryName || body.name, 'Category name', 80, 2);
  const description = cleanString(body.description, 255) || null;
  const parentCategoryId = body.parentCategoryId ? positiveId(body.parentCategoryId) : null;
  if (body.parentCategoryId && !parentCategoryId) throw fail('Choose a valid parent category.');
  return { categoryName, description, parentCategoryId };
}
router.post('/categories', asyncHandler(async (req, res) => {
  const input = categoryInput(req.body);
  if (input.parentCategoryId) {
    const [parent] = await pool.execute('SELECT category_id FROM categories WHERE category_id = ? AND is_active = 1', [input.parentCategoryId]);
    if (!parent.length) throw fail('Choose an active parent category.');
  }
  const [result] = await pool.execute(
    'INSERT INTO categories (category_name, description, parent_category_id, is_active) VALUES (?, ?, ?, 1)',
    [input.categoryName, input.description, input.parentCategoryId]
  );
  res.status(201).json({ message: 'Category created.', categoryId: result.insertId });
}));

router.put('/categories/:id', asyncHandler(async (req, res) => {
  const categoryId = positiveId(req.params.id);
  if (!categoryId) throw fail('Invalid category id.');
  const input = categoryInput(req.body);
  await inTransaction(async (connection) => {
    const [current] = await connection.execute('SELECT category_id FROM categories WITH (UPDLOCK, ROWLOCK) WHERE category_id = ?', [categoryId]);
    if (!current.length) throw fail('Category not found.', 404);
    if (input.parentCategoryId) await validateCategory(connection, input.parentCategoryId, categoryId);
    await connection.execute(
      'UPDATE categories SET category_name = ?, description = ?, parent_category_id = ? WHERE category_id = ?',
      [input.categoryName, input.description, input.parentCategoryId, categoryId]
    );
  });
  res.json({ message: 'Category updated.' });
}));

router.delete('/categories/:id', asyncHandler(async (req, res) => {
  const categoryId = positiveId(req.params.id);
  if (!categoryId) throw fail('Invalid category id.');
  const [rows] = await pool.execute(
    `SELECT c.category_id,
      (SELECT COUNT(*) FROM products p WHERE p.category_id = c.category_id) AS products_count,
      (SELECT COUNT(*) FROM categories child WHERE child.parent_category_id = c.category_id) AS children_count
     FROM categories c WHERE c.category_id = ?`, [categoryId]
  );
  if (!rows.length) throw fail('Category not found.', 404);
  if (Number(rows[0].products_count) > 0) throw fail('This category cannot be deleted while it still has products. Move or archive its products first.', 409);
  if (Number(rows[0].children_count) > 0) throw fail('This category cannot be deleted while it still has sub-categories.', 409);
  await pool.execute('DELETE FROM categories WHERE category_id = ?', [categoryId]);
  res.json({ message: 'Category deleted.' });
}));

router.post('/products/:id/stock-adjustments', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  const variantId = positiveId(req.body.variantId);
  const delta = integer(req.body.quantityChange ?? req.body.delta, { min: -1000000, max: 1000000 });
  const reason = requireText(req.body.reason, 'Adjustment reason', 255, 4);
  if (!productId || !variantId) throw fail('Choose a valid product variant.');
  if (delta === null || delta === 0) throw fail('Stock adjustment must be a non-zero whole number.');
  await inTransaction(async (connection) => {
    const [variants] = await connection.execute(
      `SELECT v.variant_id, v.stock_quantity FROM product_variants v WITH (UPDLOCK, ROWLOCK)
       JOIN products p WITH (UPDLOCK, ROWLOCK) ON p.product_id = v.product_id
       WHERE v.variant_id = ? AND v.product_id = ? AND p.deleted_at IS NULL`,
      [variantId, productId]
    );
    if (!variants.length) throw fail('The selected variant was not found.', 404);
    const previous = Number(variants[0].stock_quantity);
    const next = previous + delta;
    if (next < 0) throw fail('Stock cannot become negative.');
    await connection.execute('UPDATE product_variants SET stock_quantity = ? WHERE variant_id = ?', [next, variantId]);
    const [totalRows] = await connection.execute(
      'SELECT COALESCE(SUM(stock_quantity), 0) AS total_stock FROM product_variants WHERE product_id = ? AND is_active = 1', [productId]
    );
    const total = Number(totalRows[0].total_stock);
    await connection.execute(
      `UPDATE products SET stock_quantity = ?, product_status = CASE
       WHEN product_status = 'Discontinued' THEN 'Discontinued'
       WHEN ? = 0 THEN 'Out of Stock' ELSE 'Active' END WHERE product_id = ?`,
      [total, total, productId]
    );
    await connection.execute(
      `INSERT INTO stock_movements (product_id, variant_id, admin_id, movement_type, quantity_change, previous_stock, new_stock, reason)
       VALUES (?, ?, ?, 'Adjustment', ?, ?, ?, ?)`,
      [productId, variantId, req.user.id, delta, previous, next, reason]
    );
  });
  res.json({ message: 'Stock adjusted and movement recorded.' });
}));

router.get('/stock-movements', asyncHandler(async (req, res) => {
  const { page, limit, offset } = pagination(req.query);
  const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM stock_movements');
  const [rows] = await pool.execute(
    `SELECT sm.movement_id, sm.movement_type, sm.quantity_change, sm.previous_stock, sm.new_stock,
            sm.reason, sm.created_at, p.product_name, p.sku, v.variant_name, a.full_name AS admin_name
     FROM stock_movements sm JOIN products p ON p.product_id = sm.product_id
     LEFT JOIN product_variants v ON v.variant_id = sm.variant_id
     LEFT JOIN admins a ON a.admin_id = sm.admin_id
     ORDER BY sm.created_at DESC, sm.movement_id DESC OFFSET ? ROWS FETCH NEXT ? ROWS ONLY`, [offset, limit]
  );
  res.json({ data: rows, pagination: { page, limit, total: Number(countRows[0].total), pages: Math.ceil(Number(countRows[0].total) / limit) } });
}));

router.patch('/products/:id/low-stock-threshold', asyncHandler(async (req, res) => {
  const productId = positiveId(req.params.id);
  const threshold = integer(req.body.threshold, { min: 0, max: 1000000 });
  if (!productId || threshold === null) throw fail('Enter a valid non-negative low-stock threshold.');
  const [result] = await pool.execute(
    'UPDATE products SET low_stock_threshold = ? WHERE product_id = ? AND deleted_at IS NULL', [threshold, productId]
  );
  if (!result.affectedRows) throw fail('Product not found.', 404);
  res.json({ message: 'Low-stock threshold updated.' });
}));

module.exports = { router };

