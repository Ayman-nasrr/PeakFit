# PeakFit Sports — v1.5 Checkout Update

This package is based on the integrated SQL Server edition used for v1.4. It keeps the existing Tasks 1–8, SQL Server connection, persistent customer cart, Logout and Admin Orders management, and adds the missing customer-facing order-confirmation path.

## Added

- Cart menu action: **Proceed to checkout**.
- Customer checkout page (`Task5/PeakFit_Frontend/checkout.html`).
- Order confirmation page (`Task5/PeakFit_Frontend/order-confirmation.html`).
- Customer APIs: `GET /api/account/checkout`, `POST /api/account/orders`, and `GET /api/account/orders/:id`.
- Transactional order insertion with server-side checks for customer-owned address, active shipping method, current variant price and stock.
- Order item variant/name/SKU snapshots, stock-movement entries and payment records.
- Cash on Delivery and simulated Sandbox Demo. No real gateway or money movement is included.

## Required one-time database update

After `05_cart_variant_support.sql` has already been applied, run `Task7/Backend/database/sqlserver/06_order_variant_checkout_support.sql` once in SSMS against `PeakFit_Sports`. Do not rerun the database creation, schema, seed or cart migration scripts if they were previously applied.

## Run

Copy the existing private `.env` into the new `Task7/Backend` folder, then run `npm install`, `npm run check`, `npm test`, `npm run db:check` and `npm run dev`. Detailed customer test steps and verification queries are in `CHECKOUT_SETUP_GUIDE.md`.
