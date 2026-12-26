# User Manual Draft — PeakFit Sports

## About this guide

This draft explains the customer and administrator demo paths. Current integrated screenshots are still required. Existing screenshots under `Project/Task6/evidence/final/screenshots/` come from the earlier Section6 front-end capture; they are useful for tracing the prior visual findings, not proof of the current Section9/10 interface.

## Start the integrated demo

1. Install the supported Node.js version and SQL Server listed in `Project/Task7/Backend/README.md` and the root SQL Server setup guide.
2. Copy `Project/Task7/Backend/.env.example` to `.env`; set a strong JWT secret and SQL Server connection details. Add Paymob sandbox fields only when those credentials are available.
3. Apply the schema/seed scripts for a fresh database, or apply the documented migrations in order to an existing database. Apply migration `09_section10_payments.sql` for Section10.
4. From `Project/Task7/Backend`, run `npm install`, `npm run check`, `npm test`, and then `npm start`.
5. Open the frontend through the backend origin so API calls and CSRF cookies share the correct origin. Use the readiness endpoint to confirm database connectivity.

The static preview command in the Task5 guide does not provide the integrated customer APIs, SQL Server order persistence, admin processing, or Paymob callbacks.

## Customer workflow

1. Open Home and choose a product category or use Shop.
2. Search/filter the catalog, open a product, choose an available variant, and add a valid quantity.
3. Open the cart, confirm items and totals, and continue to checkout.
4. Sign in or create a customer account. Select a saved delivery address, shipping option, coupon if available, and either COD or Paymob Test when sandbox settings are configured.
5. After checkout, use My Orders to review the recorded order and its status history. The invoice page provides the printable order summary.
6. For Paymob, finish on the hosted test page. Confirm payment state only after the server receives and verifies the provider callback.

## Administrator workflow

1. Open the separate administrator login page and sign in with the configured admin account.
2. Search/filter orders and inspect the order details allowed by the administrator's role.
3. Update order status only through an allowed workflow transition. Use the notes/history panel to explain the action.
4. For a paid Paymob order, issue an authorized full refund through Paymob. The database remains Paid until a valid signed refund callback changes it to Refunded.

## Current limitations

Paymob requires test keys, integration ID, HMAC secret, and a public HTTPS callback origin. The team must apply the migration and execute the browser matrix on its SQL Server. Re-capture current screenshots for Home, Catalog, Product, Cart, Checkout, Order History, Admin Orders, and payment selection before final submission. Do not use the existing Section6 captures as current integrated screenshots.
