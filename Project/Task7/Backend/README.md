# PeakFit Backend — SQL Server Edition (Sections 7–9)

This is the integrated Node.js + Express backend for Sections 7, 8 and 9. It connects to **Microsoft SQL Server / SQL Server Express** through the `mssql` package. The existing HTML/CSS/Vanilla JavaScript storefront, customer account UI, admin UI, API routes, and upload handling are retained.

## Folder map

- `server.js` — Express server, security headers, API/page routing, and static storefront hosting.
- `src/db.js` — SQL Server connection pool and transaction helper.
- `src/sqlserver-query.js` — positional-parameter and identity-output adapter used by the existing parameterized query code.
- `src/auth.js` — customer/admin authentication, JWT cookies, reset tokens, and role middleware.
- `src/customer.js` — customer profile, password, address book, and SQL Server-backed cart API.
- `src/cart-validation.js` — server-side validation for cart product/variant lines.
- `src/checkout-workflow.js` — checkout input validation and database-priced totals.
- `src/catalog.js` — public database-backed product catalogue.
- `src/admin.js` — dashboard, products, variants, categories, uploads, inventory, and admin tables.
- `customer-ui/` and `admin-ui/` — protected customer account and admin workspace.
- `storage/products/` — uploaded product images.
- `database/sqlserver/` — SQL Server database creation, schema, seed, login template, verification, cart-variant migration and order-checkout migration scripts.
- `migrations/007_008_backend_extensions.sql` — retained historical **MySQL-only** migration; do not execute it in SSMS.

## One-time SQL Server setup

Run the scripts from SSMS in this order on a fresh machine:

1. `database/sqlserver/00_create_database.sql`
2. `database/sqlserver/01_schema.sql`
3. `database/sqlserver/02_seed_data.sql`
4. Run `database/sqlserver/05_cart_variant_support.sql` after the seed data.
5. Run `database/sqlserver/06_order_variant_checkout_support.sql`.
6. Run `database/sqlserver/07_order_status_history.sql`.
7. Run `database/sqlserver/08_section9_commerce_completion.sql`.
8. Optionally use `database/sqlserver/03_create_app_login.template.sql` if the `peakfit_app` login does not exist; replace its password placeholder first.
9. Run `database/sqlserver/04_verify_database.sql` to inspect table and row counts.

**For an existing v1.6 database:** do not rerun the schema, seed or migrations 05–07. Run only `database/sqlserver/08_section9_commerce_completion.sql` once. It adds coupons, order total snapshots, simulated notifications and verified-review metadata. For a fresh database, apply migrations 05, 06, 07 and 08 after the seed data, in that order.

## SQL Server connection prerequisites

- SQL Server Express instance: `SQLEXPRESS`.
- TCP/IP enabled for the instance.
- Static TCP port: `14330` (or update `DB_PORT` to the port actually configured).
- SQL Server Authentication / Mixed Mode enabled, then the SQL Server service restarted.
- SQL login/database user `peakfit_app` with `db_datareader` and `db_datawriter` membership in `PeakFit_Sports`.

## Configure and run the backend

From this folder:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set the SQL Server login password, a private `JWT_SECRET` of at least 32 characters, and a strong `ADMIN_PASSWORD`. Do not commit or share `.env`.

Then run:

```bash
npm install
npm run check
npm test
npm run db:check
npm run create-admin
npm run dev
```

`npm run db:check` must report a successful connection to `PeakFit_Sports` using `peakfit_app` before starting the application.

Open:

- Storefront: `http://localhost:3000/`
- Customer account: `http://localhost:3000/account`
- Customer cart API: `GET /api/account/cart`; `POST /api/account/cart/items`; `PATCH` / `DELETE /api/account/cart/items/:variantId`; `DELETE /api/account/cart`.
- Customer checkout: `http://localhost:3000/checkout.html` (requires a signed-in customer with a saved delivery address).
- Order confirmation: `http://localhost:3000/order-confirmation.html?orderId=...` (customer-owned order only).
- Admin login: `http://localhost:3000/admin/login`
- Health check: `http://localhost:3000/health`

The backend serves the frontend from `../../Task5/PeakFit_Frontend`. For integrated testing, open the storefront through `localhost:3000`; do not use Live Server on port 5500.

## Notes

- The demo customer/admin hash values in the seed data are placeholders. Register a new customer through the storefront and create the working administrator with `npm run create-admin`.
- Run schema and seed scripts only once on a fresh database.
- Guest carts remain in browser `localStorage`. Once a customer is signed in, the cart is loaded from SQL Server; guest items are merged into the account cart on sign-in. Add, quantity update, remove, and clear operations are persisted through `/api/account/cart`.
- Customer checkout and order placement are implemented in the integrated storefront. Section 9 adds coupons, server-side discount/tax/shipping totals, printable invoices, verified-purchase reviews, and stock restoration on eligible cancellation. Configure `TAX_RATE` in `.env` (the supplied `0.14` is a coursework example to confirm with the instructor).
- For production, use HTTPS, secure cookies, managed secrets, backups, and a configured email delivery provider.


## Admin order management

The admin workspace includes an Orders page backed by protected SQL Server APIs:

- `GET /api/admin/orders` supports search, order-status/payment-status filters, date range filters and server-side pagination.
- `GET /api/admin/orders/:id` returns customer, shipping, item and payment-history details.
- `PATCH /api/admin/orders/:id/status` applies only the allowed fulfillment transitions: Pending → Processing/Cancelled, Processing → Shipped/Cancelled, and Shipped → Delivered. Delivered and Cancelled are terminal states.

Payment history is read-only from this screen. In the Section 9 release, cancelling an eligible Pending/Processing order restores each purchased variant and records a Return stock movement in the same transaction as the status update. A successfully paid Sandbox Demo order receives a simulated Refunded ledger row; real gateway refunds are not automated here.


## Customer checkout

- Sign in as a customer and add items to the saved cart.
- Open the cart menu and choose **Proceed to checkout** (or open `/checkout.html`).
- Choose a saved address, a delivery method and a payment method.
- Place the order. The server revalidates prices, stock, address ownership and shipping fee in a SQL Server transaction.
- The order, order items, payment record and stock movements are saved together; the cart is marked Checked Out.
- The customer is redirected to `/order-confirmation.html?orderId=...`, which loads the saved order from the authenticated API.

### One-time SQL Server migration

After `05_cart_variant_support.sql`, execute `06_order_variant_checkout_support.sql` once in SSMS against `PeakFit_Sports`. It adds the selected variant and its name/SKU snapshot to order items. It preserves existing demonstration orders by assigning a matching product variant.

### Payment modes

- `Cash on Delivery`: payment status is `Pending`; the amount is collected on delivery.
- `Sandbox Demo`: creates a clearly labelled simulated successful payment record. No card data is collected and no real payment is processed.


## Final release v1.6 notes

- Customer login: `/login.html`; customer order history and tracking: `/my-orders`.
- Administrator login: `/admin/login`; administration workspace: `/admin`. These are separate portals and use distinct role cookies.
- Customer order list/details are scoped to the currently authenticated customer. Admin order data is filtered by the server-side role permissions.
- For an existing SQL Server database upgraded from v1.5, run `database/sqlserver/07_order_status_history.sql` once. Do not re-run schema or seed files against the existing database.
- See `Project/DEPLOYMENT_GUIDE_AR.md` and `Project/SECURITY_REVIEW.md` for production setup and security scope.


## Final release runtime & dependencies
- Requires Node.js `>=24.23.0 <27`; use the latest security patch in the supported Node line before deployment.
- Security-updated direct packages include dotenv 18.0.10, Helmet 8.3.1, Multer 2.5.0, Sharp 0.35.6 and express-rate-limit 8.7.5.
- Run `npm run security:check` on a machine/CI runner that can reach the npm registry. This build environment could not complete `npm audit` because the registry DNS request failed; do not interpret unit tests as a dependency audit.


## Section 9 commerce features

- Apply `database/sqlserver/08_section9_commerce_completion.sql` once to an existing v1.6 database after migrations 05–07.
- Coupon rules, server-calculated tax/discount/shipping totals, customer cancellation/restock, printable invoice and verified-purchase reviews are implemented.
- See `../../Task9/README_Section9.md` for the exact setup, coupon examples and acceptance walkthrough.


## Section 9 implementation guide

See `../../Task9/README_Section9.md` for the coupon codes, Section 9 migration, tax configuration, acceptance walk-through and the list of manual SQL Server tests that remain to be run on the target database.
