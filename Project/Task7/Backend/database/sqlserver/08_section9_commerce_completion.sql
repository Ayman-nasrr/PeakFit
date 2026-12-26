/*
  PeakFit Sports - Section 9 completion migration
  Adds server-priced tax/discount snapshots, coupons, redemption tracking,
  simulated order notifications, verified-purchase review metadata, stable
  historical product-name snapshots and customer cancellation history support.

  Run once on an existing PeakFit_Sports database after migrations 05, 06 and 07.
  This script is guarded and safe to re-run; it does not recreate or reseed core tables.
*/
USE [PeakFit_Sports];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF OBJECT_ID(N'dbo.coupons', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.coupons (
    coupon_id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_coupons PRIMARY KEY,
    code NVARCHAR(40) NOT NULL,
    discount_type NVARCHAR(12) NOT NULL,
    discount_value DECIMAL(10,2) NOT NULL,
    minimum_order_value DECIMAL(10,2) NOT NULL CONSTRAINT DF_coupons_minimum DEFAULT (0),
    maximum_discount_amount DECIMAL(10,2) NULL,
    starts_at DATETIME2(0) NOT NULL,
    expires_at DATETIME2(0) NOT NULL,
    usage_limit INT NULL,
    per_customer_limit INT NULL,
    usage_count INT NOT NULL CONSTRAINT DF_coupons_usage_count DEFAULT (0),
    is_active BIT NOT NULL CONSTRAINT DF_coupons_is_active DEFAULT (1),
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_coupons_created_at DEFAULT (SYSDATETIME()),
    updated_at DATETIME2(0) NOT NULL CONSTRAINT DF_coupons_updated_at DEFAULT (SYSDATETIME()),
    CONSTRAINT UQ_coupons_code UNIQUE (code),
    CONSTRAINT CK_coupons_type CHECK (discount_type IN (N'Percentage', N'Fixed')),
    CONSTRAINT CK_coupons_value CHECK (
      (discount_type = N'Percentage' AND discount_value > 0 AND discount_value <= 100)
      OR (discount_type = N'Fixed' AND discount_value > 0)
    ),
    CONSTRAINT CK_coupons_minimum CHECK (minimum_order_value >= 0),
    CONSTRAINT CK_coupons_maximum CHECK (maximum_discount_amount IS NULL OR maximum_discount_amount >= 0),
    CONSTRAINT CK_coupons_dates CHECK (expires_at > starts_at),
    CONSTRAINT CK_coupons_usage_limit CHECK (usage_limit IS NULL OR usage_limit > 0),
    CONSTRAINT CK_coupons_customer_limit CHECK (per_customer_limit IS NULL OR per_customer_limit > 0),
    CONSTRAINT CK_coupons_usage_count CHECK (usage_count >= 0)
  );
END;
GO

IF COL_LENGTH(N'dbo.orders', N'subtotal_amount') IS NULL
  ALTER TABLE dbo.orders ADD subtotal_amount DECIMAL(10,2) NOT NULL CONSTRAINT DF_orders_subtotal_amount DEFAULT (0);
GO
IF COL_LENGTH(N'dbo.orders', N'coupon_id') IS NULL
  ALTER TABLE dbo.orders ADD coupon_id INT NULL;
GO
IF COL_LENGTH(N'dbo.orders', N'discount_amount') IS NULL
  ALTER TABLE dbo.orders ADD discount_amount DECIMAL(10,2) NOT NULL CONSTRAINT DF_orders_discount_amount DEFAULT (0);
GO
IF COL_LENGTH(N'dbo.orders', N'tax_rate') IS NULL
  ALTER TABLE dbo.orders ADD tax_rate DECIMAL(7,6) NOT NULL CONSTRAINT DF_orders_tax_rate DEFAULT (0);
GO
IF COL_LENGTH(N'dbo.orders', N'tax_amount') IS NULL
  ALTER TABLE dbo.orders ADD tax_amount DECIMAL(10,2) NOT NULL CONSTRAINT DF_orders_tax_amount DEFAULT (0);
GO
IF COL_LENGTH(N'dbo.orders', N'total_amount') IS NULL
  ALTER TABLE dbo.orders ADD total_amount DECIMAL(10,2) NOT NULL CONSTRAINT DF_orders_total_amount DEFAULT (0);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE parent_object_id = OBJECT_ID(N'dbo.orders') AND name = N'FK_orders_coupon')
  ALTER TABLE dbo.orders WITH CHECK ADD CONSTRAINT FK_orders_coupon FOREIGN KEY (coupon_id) REFERENCES dbo.coupons(coupon_id) ON DELETE NO ACTION;
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'dbo.orders') AND name = N'CK_orders_totals')
  ALTER TABLE dbo.orders WITH CHECK ADD CONSTRAINT CK_orders_totals CHECK (
    subtotal_amount >= 0 AND discount_amount >= 0 AND discount_amount <= subtotal_amount
    AND tax_rate >= 0 AND tax_rate <= 1 AND tax_amount >= 0 AND total_amount >= 0
  );
GO

/* Keep historical order lines stable when a product is renamed in the catalogue. */
IF COL_LENGTH(N'dbo.order_items', N'product_name_at_purchase') IS NULL
  ALTER TABLE dbo.order_items ADD product_name_at_purchase NVARCHAR(120) NULL;
GO
UPDATE oi
SET product_name_at_purchase = p.product_name
FROM dbo.order_items oi
JOIN dbo.products p ON p.product_id = oi.product_id
WHERE oi.product_name_at_purchase IS NULL;
GO
IF EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID(N'dbo.order_items')
    AND name = N'product_name_at_purchase'
    AND is_nullable = 1
)
  ALTER TABLE dbo.order_items ALTER COLUMN product_name_at_purchase NVARCHAR(120) NOT NULL;
GO

/* Preserve the historical totals for existing orders without changing their amounts. */
UPDATE o
SET o.subtotal_amount = totals.subtotal,
    o.discount_amount = 0,
    o.tax_rate = 0,
    o.tax_amount = 0,
    o.total_amount = totals.subtotal + o.shipping_fee
FROM dbo.orders o
CROSS APPLY (
  SELECT COALESCE(SUM(oi.quantity * oi.unit_price_at_purchase), 0) AS subtotal
  FROM dbo.order_items oi WHERE oi.order_id = o.order_id
) totals
WHERE o.subtotal_amount = 0 AND o.total_amount = 0 AND totals.subtotal > 0;
GO

IF OBJECT_ID(N'dbo.coupon_redemptions', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.coupon_redemptions (
    redemption_id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_coupon_redemptions PRIMARY KEY,
    coupon_id INT NOT NULL,
    customer_id INT NOT NULL,
    order_id INT NOT NULL,
    discount_amount DECIMAL(10,2) NOT NULL,
    redemption_status NVARCHAR(12) NOT NULL CONSTRAINT DF_coupon_redemptions_status DEFAULT (N'Applied'),
    redeemed_at DATETIME2(0) NOT NULL CONSTRAINT DF_coupon_redemptions_date DEFAULT (SYSDATETIME()),
    reversed_at DATETIME2(0) NULL,
    CONSTRAINT UQ_coupon_redemptions_order UNIQUE (order_id),
    CONSTRAINT CK_coupon_redemptions_amount CHECK (discount_amount >= 0),
    CONSTRAINT CK_coupon_redemptions_status CHECK (redemption_status IN (N'Applied', N'Reversed')),
    CONSTRAINT FK_coupon_redemptions_coupon FOREIGN KEY (coupon_id) REFERENCES dbo.coupons(coupon_id),
    CONSTRAINT FK_coupon_redemptions_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(customer_id),
    CONSTRAINT FK_coupon_redemptions_order FOREIGN KEY (order_id) REFERENCES dbo.orders(order_id)
  );
END;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.coupon_redemptions') AND name = N'IX_coupon_redemptions_customer_coupon')
  CREATE INDEX IX_coupon_redemptions_customer_coupon ON dbo.coupon_redemptions(customer_id, coupon_id, redemption_status);
GO

IF OBJECT_ID(N'dbo.order_notifications', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.order_notifications (
    notification_id BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_order_notifications PRIMARY KEY,
    order_id INT NOT NULL,
    customer_id INT NOT NULL,
    notification_type NVARCHAR(30) NOT NULL,
    channel NVARCHAR(20) NOT NULL,
    recipient NVARCHAR(150) NOT NULL,
    notification_status NVARCHAR(20) NOT NULL CONSTRAINT DF_order_notifications_status DEFAULT (N'Simulated'),
    subject NVARCHAR(160) NOT NULL,
    message NVARCHAR(500) NOT NULL,
    created_at DATETIME2(0) NOT NULL CONSTRAINT DF_order_notifications_created DEFAULT (SYSDATETIME()),
    CONSTRAINT CK_order_notifications_type CHECK (notification_type IN (N'OrderConfirmation', N'OrderStatusUpdate')),
    CONSTRAINT CK_order_notifications_channel CHECK (channel IN (N'InApp', N'SimulatedEmail')),
    CONSTRAINT CK_order_notifications_status CHECK (notification_status IN (N'Simulated', N'Queued', N'Sent', N'Failed')),
    CONSTRAINT FK_order_notifications_order FOREIGN KEY (order_id) REFERENCES dbo.orders(order_id) ON DELETE CASCADE,
    CONSTRAINT FK_order_notifications_customer FOREIGN KEY (customer_id) REFERENCES dbo.customers(customer_id) ON DELETE CASCADE
  );
END;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.order_notifications') AND name = N'IX_order_notifications_customer_date')
  CREATE INDEX IX_order_notifications_customer_date ON dbo.order_notifications(customer_id, created_at DESC);
GO

IF COL_LENGTH(N'dbo.reviews', N'order_id') IS NULL
  ALTER TABLE dbo.reviews ADD order_id INT NULL;
GO
IF COL_LENGTH(N'dbo.reviews', N'is_verified_purchase') IS NULL
  ALTER TABLE dbo.reviews ADD is_verified_purchase BIT NOT NULL CONSTRAINT DF_reviews_verified_purchase DEFAULT (0);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE parent_object_id = OBJECT_ID(N'dbo.reviews') AND name = N'FK_reviews_order')
  ALTER TABLE dbo.reviews WITH CHECK ADD CONSTRAINT FK_reviews_order FOREIGN KEY (order_id) REFERENCES dbo.orders(order_id) ON DELETE NO ACTION;
GO

/* Backfill a review as verified only when the customer has a delivered order for that product. */
UPDATE r
SET r.order_id = purchase.order_id,
    r.is_verified_purchase = 1
FROM dbo.reviews r
CROSS APPLY (
  SELECT TOP (1) o.order_id
  FROM dbo.orders o
  JOIN dbo.order_items oi ON oi.order_id = o.order_id
  WHERE o.customer_id = r.customer_id
    AND oi.product_id = r.product_id
    AND o.order_status = N'Delivered'
  ORDER BY o.order_date DESC, o.order_id DESC
) purchase
WHERE r.is_verified_purchase = 0;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.reviews') AND name = N'IX_reviews_verified_product_date')
  CREATE INDEX IX_reviews_verified_product_date ON dbo.reviews(product_id, is_verified_purchase, review_date DESC);
GO

/* Customer cancellation must be recorded in the same status history used by the UI. */
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'dbo.order_status_history') AND name = N'CK_order_status_history_source')
  ALTER TABLE dbo.order_status_history DROP CONSTRAINT CK_order_status_history_source;
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'dbo.order_status_history') AND name = N'CK_order_status_history_source')
  ALTER TABLE dbo.order_status_history WITH CHECK ADD CONSTRAINT CK_order_status_history_source
    CHECK (change_source IN (N'Checkout', N'Admin', N'Customer', N'Migration'));
GO

/* Demo coupons for coursework validation. They are time-limited and can be edited by the team. */
IF NOT EXISTS (SELECT 1 FROM dbo.coupons WHERE code = N'WELCOME10')
  INSERT INTO dbo.coupons (code, discount_type, discount_value, minimum_order_value, maximum_discount_amount, starts_at, expires_at, usage_limit, per_customer_limit)
  VALUES (N'WELCOME10', N'Percentage', 10.00, 300.00, 250.00, DATEADD(day, -1, SYSDATETIME()), DATEADD(day, 365, SYSDATETIME()), 500, 1);
GO
IF NOT EXISTS (SELECT 1 FROM dbo.coupons WHERE code = N'PEAKFIT50')
  INSERT INTO dbo.coupons (code, discount_type, discount_value, minimum_order_value, maximum_discount_amount, starts_at, expires_at, usage_limit, per_customer_limit)
  VALUES (N'PEAKFIT50', N'Fixed', 50.00, 500.00, NULL, DATEADD(day, -1, SYSDATETIME()), DATEADD(day, 365, SYSDATETIME()), 300, 1);
GO

PRINT N'Section 9 commerce completion is ready: coupons, order totals, notifications and verified-review metadata.';
GO
