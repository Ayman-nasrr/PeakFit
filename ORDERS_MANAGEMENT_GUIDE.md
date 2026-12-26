# PeakFit Sports — Admin Orders Management

The admin workspace includes an **Orders** page, with Section 9 cancellation/restock behavior. It reads `orders`, `order_items`, `customers`, `addresses`, `shipping_methods`, and `payments` records from SQL Server. For the v1.7 integrated edition, apply migration `08_section9_commerce_completion.sql` once after migrations 05–07. Order line records preserve product name, selected variant, SKU and unit price at purchase.

## Features

- Search by order number, customer name, or customer email.
- Filter by order status, latest payment status, and order-date range.
- Server-side pagination.
- View customer details, shipping address/method, order items, totals, and payment history.
- Update fulfillment status using only these transitions:
  - `Pending` → `Processing` or `Cancelled`
  - `Processing` → `Shipped` or `Cancelled`
  - `Shipped` → `Delivered`
  - `Delivered` and `Cancelled` are terminal.

## Operational notes

- Payment history is read-only in the Orders page. Do not mark a payment successful without confirmation from the payment provider or collection process.
- Cancelling an eligible Pending/Processing order restores each purchased variant and records a Return stock movement in the same transaction as the status change. Coupon redemption is reversed. A successful Sandbox Demo record receives a simulated Refunded entry; COD and real gateway payments are not automatically marked refunded.
- The Admin API is behind the existing `requireAdmin` middleware.

## Admin API

- `GET /api/admin/orders` — filters: `q`, `status`, `paymentStatus`, `dateFrom`, `dateTo`; pagination: `page`, `limit`.
- `GET /api/admin/orders/:id` — order, customer, shipping details, item and variant snapshots, and payment history.
- `PATCH /api/admin/orders/:id/status` — body: `{ "status": "Processing" }` (example).

## Verification

Run `npm run check` and `npm test` from `Project/Task7/Backend`. The workflow tests cover valid and invalid transitions. Verify the API against the local SQL Server instance after starting the backend.


## Customer checkout and order creation

The integrated storefront also provides customer checkout at `/checkout.html`. Customers must be signed in and have a saved delivery address in `/account`. The server uses current SQL Server variant prices and stock, validates the chosen shipping method, and creates the order, order items, payment record and stock movement within a transaction. Cash on Delivery records a pending payment. Sandbox Demo creates a simulated test result only; it is not a real gateway and must not be presented as real online payment. The customer's order confirmation is loaded from the owner-protected endpoint `GET /api/account/orders/:id`.


Customer invoices are available from My Orders and the order-confirmation page at `/invoice.html?orderId=...`. The invoice loads only through the authenticated customer-owned order API and can be printed/saved as PDF.
