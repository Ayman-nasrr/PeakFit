-- PeakFit Sports | SQL query pack | MySQL 8.0+
USE peakfit_sports;

-- VIEW: order_total is derived, not duplicated in the orders table.
DROP VIEW IF EXISTS vw_order_summary;
CREATE VIEW vw_order_summary AS
SELECT o.order_id,
       o.customer_id,
       c.full_name AS customer_name,
       o.order_date,
       o.order_status,
       sm.method_name AS shipping_method,
       COALESCE(SUM(oi.quantity * oi.unit_price_at_purchase), 0.00) AS items_subtotal,
       o.shipping_fee,
       COALESCE(SUM(oi.quantity * oi.unit_price_at_purchase), 0.00) + o.shipping_fee AS order_total
FROM orders o
JOIN customers c ON c.customer_id = o.customer_id
JOIN shipping_methods sm ON sm.shipping_method_id = o.shipping_method_id
LEFT JOIN order_items oi ON oi.order_id = o.order_id
GROUP BY o.order_id, o.customer_id, c.full_name, o.order_date, o.order_status,
         sm.method_name, o.shipping_fee;

-- TRIGGER: for new order items, validate stock and reduce it atomically.
-- Sample rows in data.sql are historical demonstration rows loaded before this trigger is created.
DROP TRIGGER IF EXISTS trg_order_items_check_and_decrease_stock;
DELIMITER $$
CREATE TRIGGER trg_order_items_check_and_decrease_stock
BEFORE INSERT ON order_items
FOR EACH ROW
BEGIN
  DECLARE current_stock INT UNSIGNED DEFAULT 0;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET current_stock = 0;
  SELECT stock_quantity INTO current_stock
  FROM products
  WHERE product_id = NEW.product_id
  FOR UPDATE;

  IF current_stock < NEW.quantity THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Insufficient stock for this order item';
  END IF;

  UPDATE products
  SET stock_quantity = stock_quantity - NEW.quantity
  WHERE product_id = NEW.product_id;
END$$
DELIMITER ;

-- Q01 - Order summary view
-- Read the computed order subtotal, shipping snapshot, and total for recent orders.
SELECT order_id, customer_name, order_date, items_subtotal, shipping_fee, order_total, order_status
FROM vw_order_summary
ORDER BY order_date DESC
LIMIT 10;

-- Q02 - Top 5 best-selling products
-- Rank products by units sold, using order-line quantities.
SELECT p.product_id, p.product_name, SUM(oi.quantity) AS units_sold
FROM products p
JOIN order_items oi ON oi.product_id = p.product_id
JOIN orders o ON o.order_id = oi.order_id
WHERE o.order_status <> 'Cancelled'
GROUP BY p.product_id, p.product_name
HAVING SUM(oi.quantity) > 0
ORDER BY units_sold DESC, p.product_name
LIMIT 5;

-- Q03 - Monthly revenue from successful payments
-- Group successful payment attempts by calendar month; failed/pending attempts are excluded.
SELECT DATE_FORMAT(p.paid_at, '%Y-%m') AS revenue_month,
       SUM(p.amount) AS total_revenue_egp,
       COUNT(*) AS successful_payments
FROM payments p
WHERE p.payment_status = 'Succeeded' AND p.paid_at IS NOT NULL
GROUP BY DATE_FORMAT(p.paid_at, '%Y-%m')
HAVING SUM(p.amount) > 0
ORDER BY revenue_month;

-- Q04 - Customers with no orders
-- Use NOT EXISTS to find registered customers without an order.
SELECT c.customer_id, c.full_name, c.email
FROM customers c
WHERE NOT EXISTS (
  SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id
)
ORDER BY c.customer_id;

-- Q05 - Low-stock products
-- List active products with 10 or fewer units available.
SELECT product_id, sku, product_name, stock_quantity
FROM products
WHERE product_status = 'Active' AND stock_quantity <= 10
ORDER BY stock_quantity, product_name;

-- Q06 - Average order value by month
-- Calculate average order total for non-cancelled orders using the view and GROUP BY/HAVING.
SELECT DATE_FORMAT(order_date, '%Y-%m') AS order_month,
       COUNT(*) AS order_count,
       ROUND(AVG(order_total), 2) AS average_order_value_egp
FROM vw_order_summary
WHERE order_status <> 'Cancelled'
GROUP BY DATE_FORMAT(order_date, '%Y-%m')
HAVING COUNT(*) >= 1
ORDER BY order_month;

-- Q07 - Revenue by product category
-- Aggregate item revenue by category, including only non-cancelled orders.
SELECT c.category_name,
       SUM(oi.quantity) AS units_sold,
       ROUND(SUM(oi.quantity * oi.unit_price_at_purchase), 2) AS item_revenue_egp
FROM categories c
JOIN products p ON p.category_id = c.category_id
JOIN order_items oi ON oi.product_id = p.product_id
JOIN orders o ON o.order_id = oi.order_id
WHERE o.order_status <> 'Cancelled'
GROUP BY c.category_id, c.category_name
HAVING SUM(oi.quantity) > 0
ORDER BY item_revenue_egp DESC;

-- Q08 - Products with no reviews
-- Use a LEFT JOIN to find products not yet reviewed.
SELECT p.product_id, p.product_name, p.price
FROM products p
LEFT JOIN reviews r ON r.product_id = p.product_id
WHERE r.review_id IS NULL
ORDER BY p.product_name;

-- Q09 - Orders above the average order total
-- Use a scalar subquery to compare each order total with the global average.
SELECT order_id, customer_name, order_date, order_total
FROM vw_order_summary
WHERE order_total > (SELECT AVG(order_total) FROM vw_order_summary)
ORDER BY order_total DESC;

-- Q10 - Payment success rate by payment method
-- Use GROUP BY and HAVING to summarize payment outcomes by method.
SELECT payment_method,
       COUNT(*) AS attempts,
       SUM(payment_status = 'Succeeded') AS successful_attempts,
       ROUND(100 * AVG(payment_status = 'Succeeded'), 1) AS success_rate_pct
FROM payments
GROUP BY payment_method
HAVING COUNT(*) >= 1
ORDER BY success_rate_pct DESC, attempts DESC;

-- Q11 - Customers with spend of at least EGP 3,000
-- Aggregate successful payments per customer and use HAVING to filter spend.
SELECT c.customer_id, c.full_name, ROUND(SUM(p.amount), 2) AS successful_spend_egp
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
JOIN payments p ON p.order_id = o.order_id
WHERE p.payment_status = 'Succeeded'
GROUP BY c.customer_id, c.full_name
HAVING SUM(p.amount) >= 3000
ORDER BY successful_spend_egp DESC;

-- Q12 - Current inventory and units sold
-- Combine product stock and total sold quantity, preserving products with no sales.
SELECT p.product_id, p.product_name, p.stock_quantity AS current_stock,
       COALESCE(SUM(oi.quantity), 0) AS units_sold
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.product_id
GROUP BY p.product_id, p.product_name, p.stock_quantity
ORDER BY p.stock_quantity ASC, p.product_name;

-- Q13 - Repeat customers
-- Find customers with more than one order using GROUP BY and HAVING.
SELECT c.customer_id, c.full_name, COUNT(o.order_id) AS order_count
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.full_name
HAVING COUNT(o.order_id) > 1
ORDER BY order_count DESC, c.full_name;

-- Q14 - Payments needing follow-up
-- List pending or failed payment attempts for finance/customer-support follow-up.
SELECT p.payment_id, p.order_id, c.full_name, p.amount, p.payment_method,
       p.payment_status, p.created_at
FROM payments p
JOIN orders o ON o.order_id = p.order_id
JOIN customers c ON c.customer_id = o.customer_id
WHERE p.payment_status IN ('Pending','Failed')
ORDER BY p.created_at DESC;

-- Q15 - Most-used shipping methods
-- Count orders by method and compare with the fee charged at checkout.
SELECT sm.method_name, COUNT(o.order_id) AS orders_count,
       ROUND(AVG(o.shipping_fee), 2) AS average_fee_charged_egp
FROM shipping_methods sm
LEFT JOIN orders o ON o.shipping_method_id = sm.shipping_method_id
GROUP BY sm.shipping_method_id, sm.method_name
HAVING COUNT(o.order_id) > 0
ORDER BY orders_count DESC, sm.method_name;

