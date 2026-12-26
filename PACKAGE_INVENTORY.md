# Package Inventory — PeakFit Sports Sections 1–9

| Section | Main deliverables |
|---|---|
| Task1 | Business analysis, project scope, ERD and business rules |
| Task2 | Original MySQL relational schema, normalization report, SQL DDL, seed data and query evidence |
| Task3 | SRS-lite, use-case descriptions and UML supporting material |
| Task4 | Personas, journey map, sitemap, wireframes, style guide and accepted prototype |
| Task5 | Responsive storefront, reusable customer-facing components and browser evidence |
| Task6 | Search/filter/sort/pagination, product interactions, form validation, UX states and Lighthouse evidence |
| Task7 | Express + SQL Server backend, customer/admin authentication, address book, persistent variant-aware cart, checkout, coupons, order history, cancellation and review APIs |
| Task8 | Protected admin dashboard, role-scoped order management, product/category/inventory management and safe image upload |
| Task9 | Coupon rules, server-side totals/tax, checkout transaction, stock restore on cancellation, invoice, notifications and verified-purchase reviews |

Key Section 9 files:
- `Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql`
- `Project/Task7/Backend/src/coupon-workflow.js`
- `Project/Task7/Backend/src/order-operations.js`
- `Project/Task7/Backend/customer-ui/orders.js`
- `Project/Task5/PeakFit_Frontend/checkout.html` and `js/pages/checkout.js`
- `Project/Task5/PeakFit_Frontend/invoice.html` and `js/pages/invoice.js`
- `Project/Task5/PeakFit_Frontend/js/pages/product-details.js`
- `Project/Task9/README_Section9.md`

Original SQL Server schema/seed files and Sections 1–8 materials remain in the package. The current release implements Section 9; Sections 10–12 remain separate future stages.
