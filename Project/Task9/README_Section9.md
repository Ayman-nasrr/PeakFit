# PeakFit Sports — Section 9: Shopping Cart, Checkout & Order Management

This section completes the Section 9 deliverables from the E-Commerce student brief.

## Implemented deliverables

### D1 — Shopping Cart
- Signed-in customer carts are persisted in SQL Server.
- Cart lines are variant-aware; the selected size/colour/option is retained.
- The server validates product availability, selected variant and stock before cart mutations and again during checkout.
- The server remains authoritative for prices and totals.

### D2 — Coupons and Discounts
- Percentage and fixed-value coupon types are supported.
- Coupon validation enforces active state, start/expiry dates, minimum order subtotal, global usage limit and per-customer usage limit.
- Percentage discounts can have a maximum discount cap; discounts cannot exceed the subtotal.
- Migration `08_section9_commerce_completion.sql` creates two editable coursework examples: `WELCOME10` and `PEAKFIT50`.
- Coupon redemption is saved against the order. Cancelling an eligible order reverses the redemption and releases the usage count.

### D3 — Checkout Flow
- Customer selects a saved address and an active shipping method.
- The server calculates item subtotal, coupon discount, configured tax, shipping fee and grand total.
- The final checkout transaction re-reads prices and stock from SQL Server; it does not trust totals submitted by the browser.
- Successful order creation stores the order, product-name/variant/price line snapshots, payment record, stock movements, status history and simulated confirmation notification in one database transaction. Historical order descriptions remain stable if a catalogue product is renamed.
- The order confirmation page shows the final amounts and links to the invoice.

### D4 — Order Management
- Customers can view paginated order history, open order details, review status history, print/save an invoice, and cancel while the order is `Pending` or `Processing`.
- Administrators can list orders and use the existing controlled status workflow: `Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`.
- A status-history record and in-app notification record are stored on each status update.
- The invoice is an owner-scoped HTML invoice designed for browser Print / Save as PDF.

### D5 — Stock Consistency
- Order creation uses a SQL Server transaction and re-checks inventory under locks before decrementing it.
- Cancellation restores each purchased variant's quantity and writes a `Return` stock movement in the same transaction as the status change.
- Aggregate product stock is recalculated from active variants after sale/restock.
- A repeated cancellation does not restock a second time.
- A successful `Sandbox Demo` payment receives a clearly simulated `Refunded` payment record if the order is cancelled. COD is not marked paid; real payment-provider refunds are out of scope for Section 9 and belong to Section 10.

### D6 — Reviews and Ratings
- Only customers with a `Delivered` order containing the product can submit or update a review.
- Reviews are marked as verified purchases and only verified reviews contribute to displayed product averages.
- Product pages show the verified-review average and the verified review list.

## SQL Server setup

For an existing v1.6 SQL Server database, run this migration once:

```text
Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql
```

It is guarded for repeat execution and does not recreate core tables or reseed the database. It adds coupon, coupon-redemption, order-notification and order-total support; verified-review metadata; customer status-history source support; and a product-name-at-purchase snapshot for historical order lines. It also inserts the two demo coupons only if their codes do not already exist.

**Do not rerun** the base schema, seed-data script or migrations `05`, `06` or `07` on an existing database.

## Configuration

Set `TAX_RATE` in `Project/Task7/Backend/.env` as a decimal fraction (`0.14` means 14%). The package currently supplies `0.14` as a coursework demo assumption; confirm the rate required by the instructor/business and change it if necessary. The server uses this value when calculating the taxable base after discount. Shipping is added after tax in this coursework implementation. This is a configurable software assumption, not a tax/legal determination.

## Local verification

From `Project/Task7/Backend`:

```bash
npm install
npm run check
npm test
npm run db:check
npm run dev
```

The automated tests cover coupon date/usage/minimum/discount rules, checkout validation and server-side arithmetic, order status transitions, cancellation refund eligibility for Sandbox Demo, and SQL Server query conversion. `npm run db:check` and a full browser walkthrough must still be executed against the team's SQL Server database.

## Manual acceptance walkthrough

1. Sign in as a customer and add a product option to the cart.
2. Change its quantity; try a quantity above stock and verify that the server rejects it.
3. Open Checkout, choose a saved address and shipping method.
4. Apply `WELCOME10` to a cart meeting its minimum order; verify the percentage discount and cap.
5. Apply `PEAKFIT50` to a cart meeting its minimum; verify the fixed discount.
6. Try an unknown, expired, below-minimum or already-used coupon; checkout should reject it.
7. Confirm the order using COD or Sandbox Demo.
8. Verify the order, order items, payment, notification and stock movement in SQL Server.
9. Open My Orders, view status history and print/save the invoice.
10. Cancel a Pending/Processing order and verify stock is restored once; verify the coupon redemption is reversed.
11. Move a test order to Delivered as an administrator; sign in as the buyer and submit a review.
12. Confirm the review is shown as a verified buyer review and contributes to the product's average rating.

## Known boundary

The confirmation email is simulated and recorded in `order_notifications`; this Section 9 implementation does not send real email. The Sandbox Demo payment does not process money or store card details. Real gateway callbacks/webhooks and provider-backed refunds are deliverables of Section 10.
