/*
  PeakFit Sports - persist selected product variants in customer carts.
  SQL Server Express migration.

  Safe to run after the base schema and seed data. It is also safe to rerun
  after a partially completed attempt: dependent indexes/constraints are
  removed before changing variant_id, then recreated in the correct order.
*/
USE PeakFit_Sports;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

-- Add the column in a separate batch so SQL Server compiles later references
-- only after the column exists.
IF COL_LENGTH(N'dbo.cart_items', N'variant_id') IS NULL
BEGIN
    ALTER TABLE dbo.cart_items ADD variant_id INT NULL;
END;
GO

BEGIN TRY
    BEGIN TRANSACTION;

    -- Assign a valid active variant to any pre-existing cart row that does
    -- not yet have one. The chosen variant must belong to that product.
    UPDATE ci
       SET ci.variant_id = chosen.variant_id
    FROM dbo.cart_items AS ci
    CROSS APPLY (
        SELECT TOP (1) pv.variant_id
        FROM dbo.product_variants AS pv
        WHERE pv.product_id = ci.product_id
          AND pv.is_active = 1
        ORDER BY pv.variant_id ASC
    ) AS chosen
    WHERE ci.variant_id IS NULL;

    IF EXISTS (SELECT 1 FROM dbo.cart_items WHERE variant_id IS NULL)
    BEGIN
        ;THROW 51001, 'Cart variant migration stopped: one or more cart products do not have an active product variant.', 1;
    END;

    -- Remove every known object that depends on variant_id BEFORE ALTER COLUMN.
    -- SQL Server will not alter the column while a unique constraint, FK, or
    -- index references it.
    IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE parent_object_id = OBJECT_ID(N'dbo.cart_items')
          AND name = N'FK_cart_items_variant'
    )
    BEGIN
        ALTER TABLE dbo.cart_items DROP CONSTRAINT FK_cart_items_variant;
    END;

    IF EXISTS (
        SELECT 1 FROM sys.key_constraints
        WHERE parent_object_id = OBJECT_ID(N'dbo.cart_items')
          AND name = N'UQ_cart_items_cart_variant'
    )
    BEGIN
        ALTER TABLE dbo.cart_items DROP CONSTRAINT UQ_cart_items_cart_variant;
    END;

    IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.cart_items')
          AND name = N'IX_cart_items_variant_id'
    )
    BEGIN
        DROP INDEX IX_cart_items_variant_id ON dbo.cart_items;
    END;

    -- Replace the old one-row-per-product rule with one row per selected variant.
    IF EXISTS (
        SELECT 1 FROM sys.key_constraints
        WHERE parent_object_id = OBJECT_ID(N'dbo.cart_items')
          AND name = N'UQ_cart_items_cart_product'
    )
    BEGIN
        ALTER TABLE dbo.cart_items DROP CONSTRAINT UQ_cart_items_cart_product;
    END;

    -- Make variant_id mandatory only after dependent objects have been removed.
    IF EXISTS (
        SELECT 1 FROM sys.columns
        WHERE object_id = OBJECT_ID(N'dbo.cart_items')
          AND name = N'variant_id'
          AND is_nullable = 1
    )
    BEGIN
        ALTER TABLE dbo.cart_items ALTER COLUMN variant_id INT NOT NULL;
    END;

    -- Recreate the variant-specific uniqueness, FK, and lookup index.
    ALTER TABLE dbo.cart_items
      ADD CONSTRAINT UQ_cart_items_cart_variant UNIQUE (cart_id, variant_id);

    ALTER TABLE dbo.cart_items WITH CHECK
      ADD CONSTRAINT FK_cart_items_variant
      FOREIGN KEY (variant_id) REFERENCES dbo.product_variants(variant_id) ON DELETE NO ACTION;

    CREATE INDEX IX_cart_items_variant_id ON dbo.cart_items(variant_id);

    COMMIT TRANSACTION;
    PRINT 'Cart variant support is ready.';
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
