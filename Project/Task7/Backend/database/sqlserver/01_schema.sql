/*
  PeakFit Sports - SQL Server schema
  Converted from the project's Task2/schema.sql and Task7 Backend migration 007_008_backend_extensions.sql.
  Target: SQL Server Express / SQL Server 2016+ (SSMS is the management client).

  Run this script ONCE in the newly-created PeakFit_Sports database.
  It creates the original Section 2 tables plus the structural additions required by Sections 7 and 8.
  Seed/demo data is intentionally kept in a separate script.
*/
USE [PeakFit_Sports];
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

-- 1. Roles
CREATE TABLE dbo.roles (
    role_id INT IDENTITY(1,1) NOT NULL,
    role_name NVARCHAR(50) NOT NULL,
    [description] NVARCHAR(255) NULL,
    CONSTRAINT PK_roles PRIMARY KEY (role_id),
    CONSTRAINT UQ_roles_role_name UNIQUE (role_name)
);
GO

-- 2. Admins
CREATE TABLE dbo.admins (
    admin_id INT IDENTITY(1,1) NOT NULL,
    role_id INT NOT NULL,
    full_name NVARCHAR(100) NOT NULL,
    email NVARCHAR(150) NOT NULL,
    password_hash NVARCHAR(255) NOT NULL,
    is_active BIT NOT NULL CONSTRAINT DF_admins_is_active DEFAULT (1),
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_admins_created_at DEFAULT (SYSDATETIME()),
    auth_version INT NOT NULL CONSTRAINT DF_admins_auth_version DEFAULT (0),
    CONSTRAINT PK_admins PRIMARY KEY (admin_id),
    CONSTRAINT UQ_admins_email UNIQUE (email),
    CONSTRAINT CK_admins_auth_version CHECK (auth_version >= 0),
    CONSTRAINT FK_admins_role FOREIGN KEY (role_id) REFERENCES dbo.roles(role_id) ON DELETE NO ACTION
);
GO

-- 3. Categories (includes Section 7/8 parent category support)
CREATE TABLE dbo.categories (
    category_id INT IDENTITY(1,1) NOT NULL,
    parent_category_id INT NULL,
    category_name NVARCHAR(80) NOT NULL,
    [description] NVARCHAR(255) NULL,
    is_active BIT NOT NULL CONSTRAINT DF_categories_is_active DEFAULT (1),
    CONSTRAINT PK_categories PRIMARY KEY (category_id),
    CONSTRAINT UQ_categories_name UNIQUE (category_name),
    CONSTRAINT FK_categories_parent FOREIGN KEY (parent_category_id) REFERENCES dbo.categories(category_id) ON DELETE NO ACTION
);
GO

-- 4. Customers
CREATE TABLE dbo.customers (
    customer_id INT IDENTITY(1,1) NOT NULL,
    full_name NVARCHAR(100) NOT NULL,
    email NVARCHAR(150) NOT NULL,
    password_hash NVARCHAR(255) NOT NULL,
    phone NVARCHAR(20) NULL,
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_customers_created_at DEFAULT (SYSDATETIME()),
    is_active BIT NOT NULL CONSTRAINT DF_customers_is_active DEFAULT (1),
    auth_version INT NOT NULL CONSTRAINT DF_customers_auth_version DEFAULT (0),
    CONSTRAINT PK_customers PRIMARY KEY (customer_id),
    CONSTRAINT UQ_customers_email UNIQUE (email),
    CONSTRAINT CK_customers_auth_version CHECK (auth_version >= 0)
);
GO

-- 5. Addresses
CREATE TABLE dbo.addresses (
    address_id INT IDENTITY(1,1) NOT NULL,
    customer_id INT NOT NULL,
    recipient_name NVARCHAR(100) NOT NULL,
    phone NVARCHAR(20) NOT NULL,
    city NVARCHAR(80) NOT NULL,
    area NVARCHAR(80) NOT NULL,
    street_address NVARCHAR(200) NOT NULL,
    postal_code NVARCHAR(15) NULL,
    is_default BIT NOT NULL CONSTRAINT DF_addresses_is_default DEFAULT (0),
    CONSTRAINT PK_addresses PRIMARY KEY (address_id),
    CONSTRAINT UQ_addresses_id_customer UNIQUE (address_id, customer_id),
    CONSTRAINT FK_addresses_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(customer_id) ON DELETE NO ACTION
);
GO

-- 6. Carts
CREATE TABLE dbo.carts (
    cart_id INT IDENTITY(1,1) NOT NULL,
    customer_id INT NOT NULL,
    cart_status NVARCHAR(20) NOT NULL CONSTRAINT DF_carts_status DEFAULT (N'Active'),
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_carts_created_at DEFAULT (SYSDATETIME()),
    updated_at DATETIME2(0) NOT NULL CONSTRAINT DF_carts_updated_at DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_carts PRIMARY KEY (cart_id),
    CONSTRAINT UQ_carts_customer UNIQUE (customer_id),
    CONSTRAINT CK_carts_status CHECK (cart_status IN (N'Active', N'Checked Out', N'Abandoned')),
    CONSTRAINT FK_carts_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(customer_id) ON DELETE CASCADE
);
GO

-- 7. Shipping methods
CREATE TABLE dbo.shipping_methods (
    shipping_method_id INT IDENTITY(1,1) NOT NULL,
    method_name NVARCHAR(80) NOT NULL,
    fee DECIMAL(10,2) NOT NULL,
    estimated_days NVARCHAR(30) NOT NULL,
    is_active BIT NOT NULL CONSTRAINT DF_shipping_methods_is_active DEFAULT (1),
    CONSTRAINT PK_shipping_methods PRIMARY KEY (shipping_method_id),
    CONSTRAINT UQ_shipping_methods_name UNIQUE (method_name),
    CONSTRAINT CK_shipping_methods_fee CHECK (fee >= 0)
);
GO

-- 8. Products (includes Section 7/8 soft-delete and low-stock fields)
CREATE TABLE dbo.products (
    product_id INT IDENTITY(1,1) NOT NULL,
    category_id INT NOT NULL,
    sku NVARCHAR(40) NOT NULL,
    product_name NVARCHAR(120) NOT NULL,
    [description] NVARCHAR(MAX) NULL,
    brand NVARCHAR(80) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock_quantity INT NOT NULL CONSTRAINT DF_products_stock DEFAULT (0),
    image_url NVARCHAR(255) NULL,
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_products_created_at DEFAULT (SYSDATETIME()),
    product_status NVARCHAR(20) NOT NULL CONSTRAINT DF_products_status DEFAULT (N'Active'),
    deleted_at DATETIME2(0) NULL,
    low_stock_threshold INT NOT NULL CONSTRAINT DF_products_low_stock_threshold DEFAULT (5),
    CONSTRAINT PK_products PRIMARY KEY (product_id),
    CONSTRAINT UQ_products_sku UNIQUE (sku),
    CONSTRAINT CK_products_price CHECK (price >= 0),
    CONSTRAINT CK_products_stock CHECK (stock_quantity >= 0),
    CONSTRAINT CK_products_low_stock_threshold CHECK (low_stock_threshold >= 0),
    CONSTRAINT CK_products_status CHECK (product_status IN (N'Active', N'Out of Stock', N'Discontinued')),
    CONSTRAINT FK_products_category FOREIGN KEY (category_id) REFERENCES dbo.categories(category_id) ON DELETE NO ACTION
);
GO

-- 9. Cart items
CREATE TABLE dbo.cart_items (
    cart_item_id INT IDENTITY(1,1) NOT NULL,
    cart_id INT NOT NULL,
    product_id INT NOT NULL,
    variant_id INT NULL, -- populated and constrained by 05_cart_variant_support.sql after seed data
    quantity INT NOT NULL,
    added_at DATETIME2(0) NOT NULL CONSTRAINT DF_cart_items_added_at DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_cart_items PRIMARY KEY (cart_item_id),
    CONSTRAINT UQ_cart_items_cart_product UNIQUE (cart_id, product_id),
    CONSTRAINT CK_cart_items_quantity CHECK (quantity > 0),
    CONSTRAINT FK_cart_items_cart FOREIGN KEY (cart_id) REFERENCES dbo.carts(cart_id) ON DELETE CASCADE,
    CONSTRAINT FK_cart_items_product FOREIGN KEY (product_id) REFERENCES dbo.products(product_id) ON DELETE NO ACTION
);
GO

-- 10. Product specifications
CREATE TABLE dbo.product_specifications (
    specification_id INT IDENTITY(1,1) NOT NULL,
    product_id INT NOT NULL,
    spec_name NVARCHAR(80) NOT NULL,
    spec_value NVARCHAR(120) NOT NULL,
    display_order INT NOT NULL CONSTRAINT DF_product_specifications_display_order DEFAULT (1),
    CONSTRAINT PK_product_specifications PRIMARY KEY (specification_id),
    CONSTRAINT UQ_product_specs_product_name UNIQUE (product_id, spec_name),
    CONSTRAINT CK_product_specifications_display_order CHECK (display_order >= 0),
    CONSTRAINT FK_product_specs_product FOREIGN KEY (product_id) REFERENCES dbo.products(product_id) ON DELETE CASCADE
);
GO

-- 11. Reviews
CREATE TABLE dbo.reviews (
    review_id INT IDENTITY(1,1) NOT NULL,
    customer_id INT NOT NULL,
    product_id INT NOT NULL,
    rating TINYINT NOT NULL,
    review_text NVARCHAR(MAX) NULL,
    review_date DATETIME2(0) NOT NULL CONSTRAINT DF_reviews_review_date DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_reviews PRIMARY KEY (review_id),
    CONSTRAINT UQ_reviews_customer_product UNIQUE (customer_id, product_id),
    CONSTRAINT CK_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT FK_reviews_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(customer_id) ON DELETE CASCADE,
    CONSTRAINT FK_reviews_product FOREIGN KEY (product_id) REFERENCES dbo.products(product_id) ON DELETE NO ACTION
);
GO

-- 12. Orders
CREATE TABLE dbo.orders (
    order_id INT IDENTITY(1,1) NOT NULL,
    customer_id INT NOT NULL,
    shipping_address_id INT NOT NULL,
    shipping_method_id INT NOT NULL,
    order_date DATETIME2(0) NOT NULL CONSTRAINT DF_orders_order_date DEFAULT (SYSDATETIME()),
    order_status NVARCHAR(20) NOT NULL CONSTRAINT DF_orders_status DEFAULT (N'Pending'),
    shipping_fee DECIMAL(10,2) NOT NULL CONSTRAINT DF_orders_shipping_fee DEFAULT (0.00),
    CONSTRAINT PK_orders PRIMARY KEY (order_id),
    CONSTRAINT CK_orders_status CHECK (order_status IN (N'Pending', N'Processing', N'Shipped', N'Delivered', N'Cancelled')),
    CONSTRAINT CK_orders_shipping_fee CHECK (shipping_fee >= 0),
    CONSTRAINT FK_orders_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(customer_id) ON DELETE NO ACTION,
    CONSTRAINT FK_orders_customer_address FOREIGN KEY (shipping_address_id, customer_id) REFERENCES dbo.addresses(address_id, customer_id) ON DELETE NO ACTION,
    CONSTRAINT FK_orders_shipping_method FOREIGN KEY (shipping_method_id) REFERENCES dbo.shipping_methods(shipping_method_id) ON DELETE NO ACTION
);
GO

-- 13. Order items
CREATE TABLE dbo.order_items (
    order_item_id INT IDENTITY(1,1) NOT NULL,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price_at_purchase DECIMAL(10,2) NOT NULL,
    CONSTRAINT PK_order_items PRIMARY KEY (order_item_id),
    CONSTRAINT UQ_order_items_order_product UNIQUE (order_id, product_id),
    CONSTRAINT CK_order_items_quantity CHECK (quantity > 0),
    CONSTRAINT CK_order_items_price CHECK (unit_price_at_purchase >= 0),
    CONSTRAINT FK_order_items_order FOREIGN KEY (order_id) REFERENCES dbo.orders(order_id) ON DELETE NO ACTION,
    CONSTRAINT FK_order_items_product FOREIGN KEY (product_id) REFERENCES dbo.products(product_id) ON DELETE NO ACTION
);
GO

-- 14. Payments
CREATE TABLE dbo.payments (
    payment_id INT IDENTITY(1,1) NOT NULL,
    order_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_method NVARCHAR(30) NOT NULL,
    payment_status NVARCHAR(20) NOT NULL CONSTRAINT DF_payments_status DEFAULT (N'Pending'),
    transaction_ref NVARCHAR(100) NULL,
    provider_order_ref NVARCHAR(100) NULL,
    paid_at DATETIME2(0) NULL,
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_payments_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_payments PRIMARY KEY (payment_id),
    CONSTRAINT CK_payments_amount CHECK (amount >= 0),
    CONSTRAINT CK_payments_status CHECK (payment_status IN (N'Pending', N'Paid', N'Failed', N'Refunded')),
    CONSTRAINT FK_payments_order FOREIGN KEY (order_id) REFERENCES dbo.orders(order_id) ON DELETE NO ACTION
);
GO

-- 15. Product variants (Section 7/8)
CREATE TABLE dbo.product_variants (
    variant_id INT IDENTITY(1,1) NOT NULL,
    product_id INT NOT NULL,
    variant_name NVARCHAR(80) NOT NULL,
    size NVARCHAR(40) NULL,
    color NVARCHAR(40) NULL,
    variant_sku NVARCHAR(60) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock_quantity INT NOT NULL CONSTRAINT DF_product_variants_stock DEFAULT (0),
    is_active BIT NOT NULL CONSTRAINT DF_product_variants_is_active DEFAULT (1),
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_product_variants_created_at DEFAULT (SYSDATETIME()),
    updated_at DATETIME2(0) NOT NULL CONSTRAINT DF_product_variants_updated_at DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_product_variants PRIMARY KEY (variant_id),
    CONSTRAINT UQ_product_variants_sku UNIQUE (variant_sku),
    CONSTRAINT UQ_product_variants_name UNIQUE (product_id, variant_name),
    CONSTRAINT CK_product_variants_price CHECK (price >= 0),
    CONSTRAINT CK_product_variants_stock CHECK (stock_quantity >= 0),
    CONSTRAINT FK_product_variants_product FOREIGN KEY (product_id) REFERENCES dbo.products(product_id) ON DELETE CASCADE
);
GO

-- 16. Product images (Section 7/8)
CREATE TABLE dbo.product_images (
    image_id INT IDENTITY(1,1) NOT NULL,
    product_id INT NOT NULL,
    image_path NVARCHAR(255) NOT NULL,
    alt_text NVARCHAR(255) NOT NULL,
    is_main BIT NOT NULL CONSTRAINT DF_product_images_is_main DEFAULT (0),
    sort_order INT NOT NULL CONSTRAINT DF_product_images_sort_order DEFAULT (1),
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_product_images_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_product_images PRIMARY KEY (image_id),
    CONSTRAINT CK_product_images_sort_order CHECK (sort_order >= 0),
    CONSTRAINT FK_product_images_product FOREIGN KEY (product_id) REFERENCES dbo.products(product_id) ON DELETE CASCADE
);
GO

-- 17. Stock movements (Section 7/8)
CREATE TABLE dbo.stock_movements (
    movement_id BIGINT IDENTITY(1,1) NOT NULL,
    product_id INT NOT NULL,
    variant_id INT NULL,
    admin_id INT NULL,
    movement_type NVARCHAR(20) NOT NULL,
    quantity_change INT NOT NULL,
    previous_stock INT NOT NULL,
    new_stock INT NOT NULL,
    reason NVARCHAR(255) NOT NULL,
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_stock_movements_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_stock_movements PRIMARY KEY (movement_id),
    CONSTRAINT CK_stock_movements_previous_stock CHECK (previous_stock >= 0),
    CONSTRAINT CK_stock_movements_new_stock CHECK (new_stock >= 0),
    CONSTRAINT FK_stock_movements_product FOREIGN KEY (product_id) REFERENCES dbo.products(product_id) ON DELETE NO ACTION,
    CONSTRAINT FK_stock_movements_variant FOREIGN KEY (variant_id) REFERENCES dbo.product_variants(variant_id) ON DELETE SET NULL,
    CONSTRAINT FK_stock_movements_admin FOREIGN KEY (admin_id) REFERENCES dbo.admins(admin_id) ON DELETE SET NULL
);
GO

-- 18. Password reset tokens (Section 7/8)
CREATE TABLE dbo.password_reset_tokens (
    reset_id BIGINT IDENTITY(1,1) NOT NULL,
    customer_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME2(0) NOT NULL,
    used_at DATETIME2(0) NULL,
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_password_reset_tokens_created_at DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_password_reset_tokens PRIMARY KEY (reset_id),
    CONSTRAINT UQ_password_reset_token_hash UNIQUE (token_hash),
    CONSTRAINT FK_password_reset_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(customer_id) ON DELETE CASCADE
);
GO

-- Original Section 2 indexes
CREATE INDEX IX_products_product_name ON dbo.products(product_name);
CREATE INDEX IX_products_category_id ON dbo.products(category_id);
CREATE INDEX IX_orders_order_date ON dbo.orders(order_date);
CREATE INDEX IX_orders_customer_date ON dbo.orders(customer_id, order_date);
CREATE INDEX IX_order_items_product_id ON dbo.order_items(product_id);
CREATE INDEX IX_payments_status_paid_at ON dbo.payments(payment_status, paid_at);
CREATE INDEX IX_cart_items_product_id ON dbo.cart_items(product_id);
GO

-- Section 7/8 indexes
CREATE INDEX IX_product_variants_product ON dbo.product_variants(product_id, is_active);
CREATE INDEX IX_product_images_product ON dbo.product_images(product_id, sort_order);
CREATE INDEX IX_stock_movements_product_date ON dbo.stock_movements(product_id, created_at);
CREATE INDEX IX_stock_movements_admin_date ON dbo.stock_movements(admin_id, created_at);
CREATE INDEX IX_password_reset_customer_expiry ON dbo.password_reset_tokens(customer_id, expires_at);
CREATE INDEX IX_products_deleted_stock ON dbo.products(deleted_at, stock_quantity);
CREATE INDEX IX_categories_parent ON dbo.categories(parent_category_id);
GO

PRINT N'PeakFit_Sports schema created successfully: 18 tables and indexes.';
GO


