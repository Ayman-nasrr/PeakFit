# PeakFit Sports — E-Commerce Course Project

A single-store B2C sports and fitness e-commerce project for the E-Commerce course at the Faculty of Computers and Information, Minia University.

## Complete project contents

| Folder | Section | Current contents |
|---|---|---|
| `Task1/` | Business Analysis & ERD | Team registration, business idea, project scope, ERD and business rules |
| `Task2/` | Relational Schema & Database | Original MySQL relational schema, normalization report, SQL DDL, sample data and queries (retained as the original Section 2 deliverable) |
| `Task3/` | Requirements & UML | SRS-lite, use-case descriptions and supporting UML material |
| `Task4/` | UI/UX Design & Prototype | Personas, customer journey, sitemap, wireframes, style guide and accepted D5 prototype |
| `Task5/` | Front-End I | Responsive storefront, reusable components, design tokens and D4 evidence |
| `Task6/` | Front-End II | Search/filter/sort/pagination, product interactions, form validation, mini-cart, UX states and Lighthouse performance report |
| `Task7/` | Back-End I | Node.js + Express + SQL Server connection, customer/admin authentication, role checks, reset password, profile and address book |
| `Task8/` | Back-End II | Protected admin dashboard, product/variant CRUD, categories/sub-categories, image upload and stock management |
| `Task9/` | Cart, Checkout & Orders | Coupons, server-side tax/discount, transactional order placement, stock restoration on cancellation, invoice and verified-purchase reviews |

## Run the integrated project with SQL Server

The integrated Sections 7–9 demo uses **SQL Server Express + Node.js `>=24.23.0 <27`**. The original Section 2 MySQL submission files remain unchanged; the SQL Server-compatible schema and seed scripts are included under `Task7/Backend/database/sqlserver/`.

For a fresh SQL Server database, run the following files in SSMS, in order:

1. `Task7/Backend/database/sqlserver/00_create_database.sql`
2. `Task7/Backend/database/sqlserver/01_schema.sql`
3. `Task7/Backend/database/sqlserver/02_seed_data.sql`

Configure the SQL Server Express instance for TCP/IP on port `14330`, enable Mixed Mode authentication, and create the `peakfit_app` SQL login/database user with `db_datareader` and `db_datawriter` membership. A template is supplied in `03_create_app_login.template.sql`.

Then open `Task7/Backend`, copy `.env.example` to `.env`, set the SQL password, a random `JWT_SECRET` of at least 32 characters and a strong admin password. Run:

```bash
npm install
npm run check
npm test
npm run db:check
npm run create-admin
npm run dev
```

Open `http://localhost:3000/` for the storefront, `http://localhost:3000/account` for the protected customer account, and `http://localhost:3000/admin/login` for the admin panel. The backend serves the existing frontend from `Task5/PeakFit_Frontend`; use port 3000 for integrated testing rather than Live Server.

**Already have the database configured?** Do not rerun the schema or seed files. Follow `START_HERE_SQLSERVER_AR.md` for the remaining setup. Detailed backend instructions and assessment checklists are in `Task7/README_Section7.md`, `Task8/README_Section8.md`, and `Task7/Backend/README.md`.

## Run the earlier static storefront preview

For Sections 5–6 browser evidence without database APIs:

```bash
cd Task5/PeakFit_Frontend
python -m http.server 5500
```

Open `http://localhost:5500/`. This static-only mode uses the original JSON catalogue and does not provide the Sections 7–8 database APIs or protected account/admin pages.

## Integrated SQL Server storefront scope

The original Section 6 prototype and static-only demo are preserved as course evidence. In the integrated SQL Server edition, signed-in customer carts are persisted through the Section 7 API, and the storefront now includes a connected checkout and order-confirmation flow. Order placement validates the saved address, shipping method, current database prices and variant stock in a SQL Server transaction. Cash on Delivery is recorded as pending; **Sandbox Demo** is a simulated coursework option only and does not process a real card payment.

## Working agreements

- Keep all section deliverables in this project folder.
- Follow the accepted PeakFit prototype and Section 4 style guide.
- Never commit `.env`, credentials, uploaded personal data or production secrets.
- Every team member must contribute through their own GitHub account so the commit history accurately reflects the work performed.

See `CONTRIBUTING.md` and `Task5/D1_GitHub_Repository_Setup.md` for the collaboration workflow.


## Integrated checkout (SQL Server edition)
For a fresh database, run the SQL Server schema/seed files and migrations 05–08 in order. For the existing v1.6 database, migrations 05–07 are already applied; run `Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql` once in the existing `PeakFit_Sports` database. Then use the cart menu **Proceed to checkout** link. Checkout requires a signed-in customer, a non-empty cart and at least one saved delivery address in `/account`. The server rechecks prices, availability and shipping fee, creates the order and its items/payment record, records stock movements and clears the checked-out cart in one SQL Server transaction. Cash on Delivery remains pending until collection; Sandbox Demo is simulated only and never processes a real payment. See `../CHECKOUT_SETUP_GUIDE.md` and `Task9/README_Section9.md`.
