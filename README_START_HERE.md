# Start Here — PeakFit Sports

This ZIP contains the complete PeakFit Sports course project, Sections 1–9.

- For the current integrated SQL Server backend setup, read `START_HERE_SQLSERVER_AR.md`.
- The SQL Server-compatible backend implementation is in `Project/Task7/Backend/` and supports Sections 7–9: authentication/customer accounts, admin/catalog/stock workflows, coupons, checkout, order lifecycle, invoices and verified-purchase reviews.
- Sections 1–6 are retained from the supplied project package.
- The original Task 2 MySQL scripts are retained as the original database submission; use the SQL Server conversion scripts included in Task 7 for the integrated backend.

Do not commit `.env` or share database credentials.


### Cart persistence update
After the SQL Server seed data is installed, run `Project/Task7/Backend/database/sqlserver/05_cart_variant_support.sql` once in SSMS. It upgrades existing cart items to store the selected product variant. Signed-in customer carts are then saved in SQL Server; guest carts remain browser-local until sign-in. The storefront header includes a Log out action for authenticated users.


The integrated customer checkout and order confirmation flow is included in this update. For an existing v1.6 SQL Server database where 05–07 were already applied, run `Project/Task7/Backend/database/sqlserver/08_section9_commerce_completion.sql` once. Do not rerun the schema or seed data. Follow `Project/Task9/README_Section9.md`.
