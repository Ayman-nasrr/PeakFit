# PeakFit Sports — Customer Checkout Setup and Test (SQL Server)

This guide applies to the integrated SQL Server edition of PeakFit Sports v1.7 / Section 9. It covers coupons, server-calculated totals, transactional order placement, cancellation/restock, invoices and verified-purchase reviews; it is not the static Section 6 prototype.

## 1. Preserve the existing database

The existing `PeakFit_Sports` database, customer accounts, cart and sample data are retained. Do not recreate the database and do not rerun `00_create_database.sql`, `01_schema.sql`, `02_seed_data.sql` or `05_cart_variant_support.sql` if those steps have already been completed.

## 2. Apply the Section 9 migration once

For an existing v1.6 database where migrations 05, 06 and 07 are already applied, open this file in SSMS:

`Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql`

Select `PeakFit_Sports` (the script also contains `USE [PeakFit_Sports]`) and execute it once. It creates coupon/redemption and notification tables, adds order total snapshots and a product-name-at-purchase snapshot, and enables verified-purchase review records. Expected message: `Section 9 commerce completion is ready...`.

Do not rerun the base schema, seed data or migrations 05–07 on an existing database. Migration 08 is guarded, but still treat it as a one-time upgrade and keep a database backup before running DDL.

## 3. Start the updated backend

1. Extract this package to a new folder (for example, `Project v1.7`).
2. Copy the private `.env` file from your previous `Task7/Backend` folder into the new `Task7/Backend` folder. Do not share or commit `.env`.
3. Open a terminal in `Project/Task7/Backend` and run:

```bash
npm install
npm run check
npm test
npm run db:check
npm run dev
```

Use the integrated site at `http://localhost:3000/`; do not use Live Server on port 5500 for API testing.

## 4. Place a test order

1. Sign in to the storefront as a **Customer**.
2. Open `http://localhost:3000/account`. If the account has no saved delivery address, add one first. Checkout cannot use an unsaved address.
3. Add one or more in-stock products to the cart.
4. Open the Cart menu and choose **Proceed to checkout**, or open `http://localhost:3000/checkout.html`.
5. Choose a saved address and an active shipping method. The server obtains the shipping fee from SQL Server; it does not trust a fee submitted by the browser. The demo coupons are `WELCOME10` (10%, min 300 EGP, max 250 EGP) and `PEAKFIT50` (50 EGP, min 500 EGP).
6. Choose one payment mode:
   - **Cash on Delivery** — the payment record is saved as `Pending`; the amount is collected on delivery.
   - **Sandbox Demo** — a simulated success record is saved for coursework testing only. No real card details are requested and no real money is processed.
7. Press **Place order**. The backend revalidates address ownership, shipping method, current variant prices and stock. Within one SQL Server transaction it creates the order and product/variant/price snapshots, updates variant/product stock, records stock movements, coupon redemption, payment and simulated notification, then marks the cart as checked out.
8. The browser opens `order-confirmation.html`, which loads the saved order through a customer-owned API.

## 5. Verify in SSMS

After placing a test order, run:

```sql
USE PeakFit_Sports;
GO

SELECT TOP (10)
    o.order_id, o.customer_id, c.email, o.order_date, o.order_status,
    sm.method_name AS shipping_method, o.shipping_fee
FROM dbo.orders AS o
JOIN dbo.customers AS c ON c.customer_id = o.customer_id
JOIN dbo.shipping_methods AS sm ON sm.shipping_method_id = o.shipping_method_id
ORDER BY o.order_date DESC, o.order_id DESC;

SELECT TOP (30)
    oi.order_id, oi.product_id, oi.product_name_at_purchase,
    oi.variant_id, oi.variant_name_at_purchase, oi.variant_sku_at_purchase,
    oi.quantity, oi.unit_price_at_purchase
FROM dbo.order_items AS oi
JOIN dbo.products AS p ON p.product_id = oi.product_id
ORDER BY oi.order_item_id DESC;

SELECT TOP (20)
    payment_id, order_id, amount, payment_method, payment_status, transaction_ref, created_at
FROM dbo.payments
ORDER BY payment_id DESC;

SELECT TOP (30)
    movement_id, product_id, variant_id, movement_type, quantity_change,
    previous_stock, new_stock, reason, created_at
FROM dbo.stock_movements
WHERE movement_type = N'Sale'
ORDER BY movement_id DESC;
GO
```

## Important behavior

- Checkout requires a signed-in customer, a non-empty cart, and an address saved under that same customer account.
- Product price, stock and shipping fee are re-read from SQL Server when the order is placed.
- A failed validation or stock race rolls back the order transaction; no partial order is created.
- `TAX_RATE` is configurable in `.env` (`0.14` is a coursework example; confirm the rate with the instructor). The server calculates tax after discount and adds shipping afterward.
- Cash on Delivery is pending until collection. `Sandbox Demo` is a clearly labelled simulation, not an actual payment gateway or real card transaction.
- Cancelling a Pending/Processing order restores purchased variant stock and reverses the coupon redemption in the same transaction. A Sandbox Demo success receives a simulated Refunded row; real gateway refunds are not implemented in Section 9.
- The admin Orders page can review and update allowed fulfillment statuses. Invoice pages are owner-protected and can be printed or saved as PDF from the browser.


For the complete Section 9 scope and manual acceptance checks, see `Project/Task9/README_Section9.md` and `Project/Task9/SECTION9_ACCEPTANCE_CHECKLIST_AR.md`.
