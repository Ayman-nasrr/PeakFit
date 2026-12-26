/*
  PeakFit Sports - enable real customer checkout and retain selected variants
  in order history. Run once after 05_cart_variant_support.sql.
  This migration preserves historical order items by assigning an existing
  product variant and snapshotting its current name/SKU for legacy demo rows.
*/
USE [PeakFit_Sports];
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

IF COL_LENGTH(N'dbo.order_items', N'variant_id') IS NULL
    ALTER TABLE dbo.order_items ADD variant_id INT NULL;
GO
IF COL_LENGTH(N'dbo.order_items', N'variant_name_at_purchase') IS NULL
    ALTER TABLE dbo.order_items ADD variant_name_at_purchase NVARCHAR(80) NULL;
GO
IF COL_LENGTH(N'dbo.order_items', N'variant_sku_at_purchase') IS NULL
    ALTER TABLE dbo.order_items ADD variant_sku_at_purchase NVARCHAR(60) NULL;
GO

BEGIN TRY
    BEGIN TRANSACTION;

    UPDATE oi
       SET oi.variant_id = picked.variant_id,
           oi.variant_name_at_purchase = COALESCE(oi.variant_name_at_purchase, picked.variant_name),
           oi.variant_sku_at_purchase = COALESCE(oi.variant_sku_at_purchase, picked.variant_sku)
    FROM dbo.order_items AS oi
    CROSS APPLY (
        SELECT TOP (1) v.variant_id, v.variant_name, v.variant_sku
        FROM dbo.product_variants AS v
        WHERE v.product_id = oi.product_id
        ORDER BY CASE WHEN v.variant_id = oi.variant_id THEN 0 ELSE 1 END,
                 v.is_active DESC, v.variant_id ASC
    ) AS picked
    WHERE oi.variant_id IS NULL
       OR oi.variant_name_at_purchase IS NULL
       OR oi.variant_sku_at_purchase IS NULL;

    IF EXISTS (
        SELECT 1 FROM dbo.order_items
        WHERE variant_id IS NULL OR variant_name_at_purchase IS NULL OR variant_sku_at_purchase IS NULL
    )
        THROW 51021, 'Order variant migration stopped: one or more historical order items do not have a matching product variant.', 1;

    IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE parent_object_id = OBJECT_ID(N'dbo.order_items') AND name = N'FK_order_items_variant')
        ALTER TABLE dbo.order_items DROP CONSTRAINT FK_order_items_variant;

    IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE parent_object_id = OBJECT_ID(N'dbo.order_items') AND name = N'UQ_order_items_order_variant')
        ALTER TABLE dbo.order_items DROP CONSTRAINT UQ_order_items_order_variant;

    IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE parent_object_id = OBJECT_ID(N'dbo.order_items') AND name = N'UQ_order_items_order_product')
        ALTER TABLE dbo.order_items DROP CONSTRAINT UQ_order_items_order_product;

    IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.order_items') AND name = N'IX_order_items_variant_id')
        DROP INDEX IX_order_items_variant_id ON dbo.order_items;

    ALTER TABLE dbo.order_items ALTER COLUMN variant_id INT NOT NULL;
    ALTER TABLE dbo.order_items ALTER COLUMN variant_name_at_purchase NVARCHAR(80) NOT NULL;
    ALTER TABLE dbo.order_items ALTER COLUMN variant_sku_at_purchase NVARCHAR(60) NOT NULL;

    ALTER TABLE dbo.order_items
      ADD CONSTRAINT UQ_order_items_order_variant UNIQUE (order_id, variant_id);

    ALTER TABLE dbo.order_items WITH CHECK
      ADD CONSTRAINT FK_order_items_variant
      FOREIGN KEY (variant_id) REFERENCES dbo.product_variants(variant_id) ON DELETE NO ACTION;

    CREATE INDEX IX_order_items_variant_id ON dbo.order_items(variant_id);

    COMMIT TRANSACTION;
    PRINT N'Checkout order variant support is ready.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
