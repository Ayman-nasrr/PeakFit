# PeakFit Sports - Section 2 Submission Pack

## Deliverables
- `D1_Relational_Schema_Diagram.pdf`: diagram of the 14-table relational schema.
- `D1_Data_Dictionary.pdf`: field definitions, types, keys, constraints and design notes for all 14 tables.
- `D2_Normalization_Report.docx` / `.pdf`: UNF-to-3NF report, functional dependencies and snapshot justification.
- `schema.sql`: MySQL 8.0+ DDL, constraints, foreign keys and indexes.
- `data.sql`: fictional sample data. It includes 10+ rows in each table, 24 products in 10 categories, 12 customers and 18 orders with order items.
- `queries.sql`: creates `vw_order_summary`, creates a stock validation/decrement trigger, and provides 15 titled query examples.
- `results/`: local result-preview screenshots for the query examples.

## Run in MySQL Workbench
1. Use MySQL 8.0.16 or newer (CHECK constraints are enforced in these versions).
2. Open and execute the entire `schema.sql` script first.
3. Open and execute the entire `data.sql` script second.
4. Open and execute the entire `queries.sql` script third. The query script creates the `vw_order_summary` view and `trg_order_items_check_and_decrease_stock` trigger, then runs the SELECT examples.
5. Capture fresh screenshots in MySQL Workbench for official submission if the instructor specifically requires screenshots from the target DBMS.

## Important design decisions
- `orders` is used instead of the SQL keyword `ORDER`.
- `orders.order_total` is derived, not stored; it is calculated in `vw_order_summary`.
- `orders.shipping_fee` and `order_items.unit_price_at_purchase` are historical snapshots.
- `addresses` and `orders` use a composite foreign key so an order cannot reference another customer's address.
- Delete rules preserve order history; cart items cascade only when a cart is deleted.
- Sample accounts use clearly fictional example.com emails and demo-only password hash strings; they are not real login credentials.

## Validation note
The SQL files target MySQL 8.0+. In this environment a MySQL server/Workbench executable was not available, so the included PNGs are clearly labeled local result previews executed with an SQLite-compatible validation harness for the equivalent SELECT logic. They are not represented as screenshots captured from MySQL Workbench. Run the supplied scripts in MySQL Workbench and replace/add the screenshots before official submission.
