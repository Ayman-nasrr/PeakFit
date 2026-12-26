# PeakFit Sports — Complete Project Package (Sections 1–9, SQL Server edition)

This archive brings together the project deliverables for Sections 1 through 9, with the integrated storefront, SQL Server customer APIs, coupons, transactional checkout, customer order history, printable invoice and protected admin workspace.

## Folder map

- `Project/Task1/` — Business analysis, business idea, scope, ERD and business rules.
- `Project/Task2/` — Relational schema, normalization, SQL schema, sample data and queries.
- `Project/Task3/` — SRS-lite, use-case descriptions and supporting UML material.
- `Project/Task4/` — Personas, journey, sitemap, wireframes, style guide and high-fidelity prototype.
- `Project/Task5/` — Front-End I source, reusable components and responsive evidence.
- `Project/Task6/` — Front-End II implementation notes, automated tests, performance script and Lighthouse evidence.
- `Reference/Student_Briefs/` — Original course briefs for Sections 1–5.

## Run the storefront locally

The frontend is static HTML/CSS/Vanilla JavaScript. No npm installation is required.

1. Open a terminal in `Project/Task5/PeakFit_Frontend/`.
2. Run `python -m http.server 5500`.
3. Open `http://localhost:5500/` in a browser.

This is a local demo, not a public hosted deployment.

## Section 6 evidence

- D1–D5 automated and responsive evidence is under `Project/Task5/PeakFit_Frontend/evidence/`.
- D1–D6 implementation notes and Section 6 summary are under `Project/Task6/`.
- Final Lighthouse after-audit JSON, screenshots and PDF report are under `Project/Task6/evidence/final/`.
- Preserved Lighthouse baseline JSON, screenshots and PDF are under `Project/Task6/evidence/baseline/`.

## Verification note

The D1–D6 automated browser, responsive and Lighthouse checks passed. A separate manual keyboard-only walkthrough remains before final course submission. The original Sections 1–6 evidence is preserved. For the integrated SQL Server edition, use `START_HERE_SQLSERVER_AR.md`; the storefront APIs and backend require the SQL Server service to be running.

## Repository

https://github.com/Ayman-nasrr/PeakFit-Sports-Ecommerce


### Cart persistence update
After the SQL Server seed data is installed, run `Project/Task7/Backend/database/sqlserver/05_cart_variant_support.sql` once in SSMS. It upgrades existing cart items to store the selected product variant. Signed-in customer carts are then saved in SQL Server; guest carts remain browser-local until sign-in. The storefront header includes a Log out action for authenticated users.


For an existing v1.6 SQL Server database, run only `Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql` once (after migrations 05–07 already applied). Do not rerun schema or seed scripts. See `Project/Task9/README_Section9.md` and `SECTION9_DELIVERY_AR.md`.
