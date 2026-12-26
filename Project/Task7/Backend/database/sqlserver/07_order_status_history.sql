/*
   PeakFit Sports - Order status history
   Apply once to PeakFit_Sports after 06_order_variant_checkout_support.sql.
   Safe to re-run: table, index and initial records are guarded.
*/
USE PeakFit_Sports;
GO

IF OBJECT_ID(N'dbo.order_status_history', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.order_status_history (
        status_history_id BIGINT IDENTITY(1,1) NOT NULL,
        order_id INT NOT NULL,
        previous_status NVARCHAR(20) NULL,
        new_status NVARCHAR(20) NOT NULL,
        changed_by_admin_id INT NULL,
        change_source NVARCHAR(20) NOT NULL,
        changed_at DATETIME2(0) NOT NULL CONSTRAINT DF_order_status_history_changed_at DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT PK_order_status_history PRIMARY KEY (status_history_id),
        CONSTRAINT CK_order_status_history_new_status CHECK (new_status IN (N'Pending', N'Processing', N'Shipped', N'Delivered', N'Cancelled')),
        CONSTRAINT CK_order_status_history_previous_status CHECK (previous_status IS NULL OR previous_status IN (N'Pending', N'Processing', N'Shipped', N'Delivered', N'Cancelled')),
        CONSTRAINT CK_order_status_history_source CHECK (change_source IN (N'Checkout', N'Admin', N'Migration')),
        CONSTRAINT FK_order_status_history_order FOREIGN KEY (order_id) REFERENCES dbo.orders(order_id) ON DELETE CASCADE,
        CONSTRAINT FK_order_status_history_admin FOREIGN KEY (changed_by_admin_id) REFERENCES dbo.admins(admin_id) ON DELETE SET NULL
    );
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.order_status_history')
      AND name = N'IX_order_status_history_order_changed_at'
)
BEGIN
    CREATE INDEX IX_order_status_history_order_changed_at
      ON dbo.order_status_history(order_id, changed_at, status_history_id);
END;
GO

/* Backfill a first visible event for existing orders without rewriting order data. */
INSERT INTO dbo.order_status_history
    (order_id, previous_status, new_status, changed_by_admin_id, change_source, changed_at)
SELECT o.order_id, NULL, o.order_status, NULL, N'Migration', o.order_date
FROM dbo.orders o
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.order_status_history h WHERE h.order_id = o.order_id
);
GO

SELECT
    (SELECT COUNT(*) FROM dbo.order_status_history) AS status_history_rows,
    (SELECT COUNT(*) FROM dbo.orders) AS orders_count;
GO
