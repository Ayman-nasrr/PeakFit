-- LEGACY MYSQL-ONLY MIGRATION. Do not execute this file in SQL Server Management Studio.
-- SQL Server setup scripts are in ../database/sqlserver/.

-- PeakFit Sports | Sections 7 and 8
-- Run AFTER Task2/schema.sql and Task2/data.sql on MySQL 8.0+.
-- This migration extends the original Section 2 schema without replacing its tables.

USE peakfit_sports;

DROP PROCEDURE IF EXISTS peakfit_apply_sections_7_8;
DELIMITER //
CREATE PROCEDURE peakfit_apply_sections_7_8()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'categories' AND column_name = 'parent_category_id'
  ) THEN
    ALTER TABLE categories ADD COLUMN parent_category_id INT UNSIGNED NULL AFTER category_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'deleted_at'
  ) THEN
    ALTER TABLE products ADD COLUMN deleted_at DATETIME NULL AFTER product_status;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'low_stock_threshold'
  ) THEN
    ALTER TABLE products ADD COLUMN low_stock_threshold INT UNSIGNED NOT NULL DEFAULT 5 AFTER deleted_at;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'customers' AND column_name = 'auth_version') THEN
    ALTER TABLE customers ADD COLUMN auth_version INT UNSIGNED NOT NULL DEFAULT 0;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'admins' AND column_name = 'auth_version') THEN
    ALTER TABLE admins ADD COLUMN auth_version INT UNSIGNED NOT NULL DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'categories' AND constraint_name = 'fk_categories_parent'
  ) THEN
    ALTER TABLE categories
      ADD CONSTRAINT fk_categories_parent FOREIGN KEY (parent_category_id)
      REFERENCES categories(category_id) ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END//
DELIMITER ;

CALL peakfit_apply_sections_7_8();
DROP PROCEDURE peakfit_apply_sections_7_8;

CREATE TABLE IF NOT EXISTS product_variants (
  variant_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NOT NULL,
  variant_name VARCHAR(80) NOT NULL,
  size VARCHAR(40) NULL,
  color VARCHAR(40) NULL,
  variant_sku VARCHAR(60) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  stock_quantity INT UNSIGNED NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (variant_id),
  CONSTRAINT uq_product_variants_sku UNIQUE (variant_sku),
  CONSTRAINT uq_product_variants_name UNIQUE (product_id, variant_name),
  CONSTRAINT chk_product_variants_price CHECK (price >= 0),
  CONSTRAINT chk_product_variants_stock CHECK (stock_quantity >= 0),
  CONSTRAINT fk_product_variants_product FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_product_variants_product (product_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_images (
  image_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NOT NULL,
  image_path VARCHAR(255) NOT NULL,
  alt_text VARCHAR(255) NOT NULL,
  is_main BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (image_id),
  CONSTRAINT fk_product_images_product FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_product_images_product (product_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_movements (
  movement_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NOT NULL,
  variant_id INT UNSIGNED NULL,
  admin_id INT UNSIGNED NULL,
  movement_type VARCHAR(20) NOT NULL,
  quantity_change INT NOT NULL,
  previous_stock INT UNSIGNED NOT NULL,
  new_stock INT UNSIGNED NOT NULL,
  reason VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (movement_id),
  CONSTRAINT fk_stock_movements_product FOREIGN KEY (product_id) REFERENCES products(product_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_stock_movements_variant FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_stock_movements_admin FOREIGN KEY (admin_id) REFERENCES admins(admin_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_stock_movements_product_date (product_id, created_at),
  INDEX idx_stock_movements_admin_date (admin_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  reset_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reset_id),
  CONSTRAINT uq_password_reset_token_hash UNIQUE (token_hash),
  CONSTRAINT fk_password_reset_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_password_reset_customer_expiry (customer_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The brief's three access labels: Guest is anonymous, Customer is the storefront account,
-- and Admin is the protected back-office account. Existing specialist admin roles are retained.
INSERT INTO roles (role_name, description)
SELECT 'Guest', 'Unauthenticated visitor role.'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE role_name = 'Guest');
INSERT INTO roles (role_name, description)
SELECT 'Customer', 'Registered storefront customer role.'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE role_name = 'Customer');
INSERT INTO roles (role_name, description)
SELECT 'Admin', 'Administrative access to the protected PeakFit back office.'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE role_name = 'Admin');

-- Existing Section 2 products receive one usable variant before custom variants are created.
INSERT INTO product_variants (product_id, variant_name, variant_sku, price, stock_quantity)
SELECT p.product_id, 'Standard', CONCAT(p.sku, '-BASE'), p.price, p.stock_quantity
FROM products p
WHERE p.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.product_id);

-- A few existing demo products receive meaningful size / pack options. These rows preserve the
-- original product stock totals and are safe to inspect in the Section 8 admin panel.
DELETE FROM product_variants WHERE product_id IN (2001, 2003, 2004, 2010, 2012, 2018, 2019) AND variant_name = 'Standard';

INSERT INTO product_variants (product_id, variant_name, size, variant_sku, price, stock_quantity) VALUES
  (2001, 'Standard pair', 'Pair', 'STR-DMB-10-PAIR', 1299.00, 8),
  (2001, 'Single dumbbell', 'Single', 'STR-DMB-10-SINGLE', 699.00, 4),
  (2003, 'Light set', 'Light', 'STR-BND-05-LIGHT', 349.00, 20),
  (2003, 'Mixed resistance set', 'Mixed', 'STR-BND-05-MIXED', 449.00, 15),
  (2004, 'Standard length', 'Standard', 'CAR-ROP-01-STD', 279.00, 9),
  (2010, 'Size 4', '4', 'FOT-BAL-05-S4', 649.00, 8),
  (2010, 'Size 5', '5', 'FOT-BAL-05-S5', 649.00, 9),
  (2012, '10-piece set', '10 pieces', 'FOT-CNE-20-10', 199.00, 18),
  (2012, '20-piece set', '20 pieces', 'FOT-CNE-20-20', 299.00, 20),
  (2018, '500 ml', '500 ml', 'ACC-BTL-1L-500', 180.00, 20),
  (2018, '750 ml', '750 ml', 'ACC-BTL-1L-750', 220.00, 20),
  (2019, 'Small', 'Small', 'ACC-GLV-02-S', 369.00, 4),
  (2019, 'Medium', 'Medium', 'ACC-GLV-02-M', 369.00, 5),
  (2019, 'Large', 'Large', 'ACC-GLV-02-L', 369.00, 4)
ON DUPLICATE KEY UPDATE size = VALUES(size), variant_sku = VALUES(variant_sku),
  price = VALUES(price), stock_quantity = VALUES(stock_quantity);

UPDATE products p
JOIN (
  SELECT product_id, SUM(stock_quantity) AS total_stock, MIN(price) AS base_price
  FROM product_variants WHERE is_active = TRUE GROUP BY product_id
) v ON v.product_id = p.product_id
SET p.stock_quantity = v.total_stock,
    p.price = v.base_price,
    p.product_status = CASE WHEN p.product_status = 'Discontinued' THEN 'Discontinued'
                            WHEN v.total_stock = 0 THEN 'Out of Stock' ELSE 'Active' END;

-- Reuse the accepted Section 5 product artwork for matching seeded catalogue items.
INSERT INTO product_images (product_id, image_path, alt_text, is_main, sort_order)
SELECT p.product_id, m.image_path, CONCAT(p.product_name, ' product image'), TRUE, 1
FROM products p
JOIN (
  SELECT 'STR-DMB-10' AS sku, 'assets/images/product-dumbbells.svg' AS image_path UNION ALL
  SELECT 'STR-BND-05', 'assets/images/product-bands.svg' UNION ALL
  SELECT 'ACC-GLV-02', 'assets/images/product-gloves.svg' UNION ALL
  SELECT 'FOT-BAL-05', 'assets/images/product-football.svg' UNION ALL
  SELECT 'FOT-CNE-20', 'assets/images/product-cones.svg' UNION ALL
  SELECT 'ACC-BTL-1L', 'assets/images/product-bottle.svg' UNION ALL
  SELECT 'CAR-ROP-01', 'assets/images/product-rope.svg'
) m ON m.sku = p.sku
WHERE NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.product_id);

UPDATE products p
JOIN product_images pi ON pi.product_id = p.product_id AND pi.is_main = TRUE
SET p.image_url = CONCAT('/', pi.image_path);

-- Useful indexes are added conditionally so this migration can be safely re-run.
DROP PROCEDURE IF EXISTS peakfit_add_section_indexes;
DELIMITER //
CREATE PROCEDURE peakfit_add_section_indexes()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'products' AND index_name = 'idx_products_deleted_stock') THEN
    ALTER TABLE products ADD INDEX idx_products_deleted_stock (deleted_at, stock_quantity);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'categories' AND index_name = 'idx_categories_parent') THEN
    ALTER TABLE categories ADD INDEX idx_categories_parent (parent_category_id);
  END IF;
END//
DELIMITER ;
CALL peakfit_add_section_indexes();
DROP PROCEDURE peakfit_add_section_indexes;
