# PeakFit Sports — Section 8: Back-End II

**Admin Panel & Catalog Management**

## Section 8 deliverables

| ID | Deliverable | Implementation in this project |
|---|---|---|
| D1 | Admin layout and dashboard | Protected admin area with separate navigation. Dashboard reads total orders, successful-payment revenue, active customers and low-stock item count from SQL Server. |
| D2 | Product management | Server-side create/read/update/archive. Products support multiple variants; each variant stores its own size, color, SKU, price and stock. Product archive is a soft delete, preserving order and review history. |
| D3 | Category management | Create, read, update and delete categories/sub-categories. The API blocks deletion while products or child categories remain. |
| D4 | Image upload | Multiple JPEG/PNG/WebP images per product; main-image selection; format verification, image decoding and dimension checks; UUID filenames and server-side storage. |
| D5 | Stock management | Manual variant-level stock adjustments require a reason, are recorded in `stock_movements`, update the product stock total and reject negative quantities. Every product has a low-stock threshold. |
| D6 | Admin tables and validation | Product search, category/status/low-stock filters and pagination run in SQL Server on the server. Product price, stock, variant, category and required fields are validated on the server. |

## Open the admin panel

Start the backend using the Section 7 SQL Server setup instructions, create an administrator, then open:

`http://localhost:3000/admin/login`

After successful login, the server checks the administrator JWT and active database record before returning the protected `/admin` page. The Admin API is independently protected; a Customer cannot gain access by entering an admin URL manually.

## Admin workflow

1. **Dashboard:** view order count, successful-payment revenue, active customers and low-stock products.
2. **Products:** search/filter the catalogue, create/edit products, define variants, set per-product alert thresholds, upload multiple images, select the main image and archive a product.
3. **Categories:** create top-level categories or sub-categories, edit their details and delete only empty categories with no child categories.
4. **Stock management:** select a product and variant, enter a positive or negative whole-number change and a reason. The server locks and updates the variant stock in a transaction and writes the before/after values to the audit table.

## Database additions

The SQL Server setup scripts are located in `Task7/Backend/database/sqlserver/`. The schema includes:

- `categories.parent_category_id` for sub-categories.
- `products.deleted_at` and `products.low_stock_threshold`.
- `product_variants` for independent size/color/price/stock values.
- `cart_items.variant_id` links each saved customer cart line to the selected product option; run `05_cart_variant_support.sql` after seeding.
- `product_images` for multiple images and a main-image flag.
- `stock_movements` for traceable manual stock changes.
- `password_reset_tokens` and `auth_version` for Section 7 security.

The database seed also creates the Guest, Customer and Admin role labels while retaining the specialist administrator roles from the original Section 2 sample data. It creates a baseline `Standard` variant for legacy Section 2 products so they remain manageable.

## Image policy

- Accepted formats: JPEG, PNG and WebP only; SVG uploads are intentionally rejected.
- Maximum size: 5 MB per file; maximum 8 files per request.
- Dimensions: minimum 300 × 300 pixels and maximum 6000 × 6000 pixels.
- The backend decodes the file using `sharp`, rotates according to metadata, assigns a random UUID filename and stores it under `Task7/Backend/storage/products`.
- Uploads are never stored using the original user filename.

## Section 8 demo checklist

- [ ] Open `/admin` as a Guest and as a Customer; both must be redirected to the admin login page.
- [ ] Open `/api/admin/products` without an Admin token; it must return `401`.
- [ ] Create a product with at least two variants and different prices/stocks.
- [ ] Edit the product and verify the aggregate product stock equals the active variant stock total.
- [ ] Upload several valid images, select a different main image, and verify the storefront uses it.
- [ ] Try an unsupported file type, a too-large image and an undersized image; each must be rejected.
- [ ] Try deleting a category containing products; the server must reject it.
- [ ] Try a stock adjustment that makes a variant negative; the server must reject it.
- [ ] Record a valid adjustment with a reason and inspect `stock_movements`.
- [ ] Archive a product used by an order and confirm the product record remains with `deleted_at` set.
- [ ] Use search, filters and pagination; verify the API returns only the requested page.
- [ ] Open Orders, search/filter the list, and inspect customer, shipping, items and payment history.
- [ ] Move a Pending order to Processing, a Processing order to Shipped, and a Shipped order to Delivered; verify unsupported transitions are rejected.

## Evaluation focus

Section 8 is evaluated for complete product/category management (4 marks), safe image upload (2 marks), stock/dashboard correctness (2 marks), and code quality/oral explanation (2 marks). The implementation and API checks are in `Task7/Backend/src/admin.js`.


## Admin order management extension

The admin workspace also includes an Orders page for reviewing all order records. It supports searching by order number/customer/email, filtering by order status, latest payment status and date range, viewing customer/shipping/items/payment history, and moving orders through supported fulfillment transitions. The payment history is read-only in this view. In the Section 9 release, cancelling an eligible Pending/Processing order restores its purchased variant stock and writes a Return movement inside the same transaction as the status change. A successful Sandbox Demo payment receives a simulated Refunded ledger entry; real gateway refunds are reserved for Section 10.
