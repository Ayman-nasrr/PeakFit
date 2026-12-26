# Package Inventory

Complete PeakFit Sports course project package, Sections 1–9, plus supplemental Tasks 10–12 deliverables.

| Section | Main deliverables |
|---|---|
| Task1 | Business analysis, project scope, ERD and business rules |
| Task2 | Original MySQL relational schema, normalization report, SQL DDL, seed data and query evidence |
| Task3 | SRS-lite, use-case descriptions and UML supporting material |
| Task4 | Personas, journey map, sitemap, wireframes, style guide and accepted prototype |
| Task5 | Responsive storefront, customer-facing pages, reusable components and browser evidence |
| Task6 | Search/filter/sort/pagination, product interactions, form validation, mini-cart UI, UX states and Lighthouse evidence |
| Task7 | Express + SQL Server backend, customer/admin auth, JWT authorization, reset password, profile and address book |
| Task8 | Protected admin dashboard, product variants, category management, safe image upload, stock log and server-side tables |
| Task9 | Persistent cart, coupons, checkout, transactional order placement, invoices, order lifecycle and verified-purchase reviews |

Key evidence and implementation files:
- Section 4 accepted high-fidelity prototype: `Task4/D5_High_Fidelity_Prototype.pdf`.
- Section 5 responsive evidence: `Task5/PeakFit_Frontend/evidence/`.
- Section 6 final Lighthouse report: `Task6/evidence/final/D6_Performance_Report.pdf`.
- Original Section 2 MySQL scripts: `Task2/`.
- SQL Server schema and seed scripts for the integrated backend: `Task7/Backend/database/sqlserver/`.
- Section 7 setup and checklist: `Task7/README_Section7.md`.
- Section 8 setup and checklist: `Task8/README_Section8.md`.
- Backend source and protected UIs: `Task7/Backend/`.

See `README.md` and `../START_HERE_SQLSERVER_AR.md` for integrated setup. Live SQL Server verification must be performed on the target machine using `npm run db:check`.


## Section 9 addition

- Integrated cart, coupon, checkout and order-confirmation workflows.
- Transactional order placement and stock updates; order administration and cancellation handling.
- See `Task9/README_Section9.md`, `Task9/SECTION9_ACCEPTANCE_CHECKLIST_AR.md` and `../CHECKOUT_SETUP_GUIDE.md`.

## Latest Section 8 addition

- Admin Orders management page and protected list/detail/status APIs.
- Order fulfillment transition rules and automated unit tests.
- See `Task7/Backend/src/order-workflow.js` and the root `ORDERS_MANAGEMENT_GUIDE.md`.
