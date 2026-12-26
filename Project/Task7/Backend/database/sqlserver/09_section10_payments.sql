-- Section 10: Paymob test payments and required payment states.
-- Safe to run once against the existing v1.7 SQL Server database.
USE [PeakFit_Sports];
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF COL_LENGTH('dbo.payments', 'provider_order_ref') IS NULL
    ALTER TABLE dbo.payments ADD provider_order_ref NVARCHAR(100) NULL;

IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_payments_status' AND parent_object_id = OBJECT_ID('dbo.payments'))
    ALTER TABLE dbo.payments DROP CONSTRAINT CK_payments_status;

UPDATE dbo.payments SET payment_status = N'Paid' WHERE payment_status = N'Succeeded';

ALTER TABLE dbo.payments WITH CHECK ADD CONSTRAINT CK_payments_status
    CHECK (payment_status IN (N'Pending', N'Paid', N'Failed', N'Refunded'));

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_payments_provider_order_ref' AND object_id = OBJECT_ID('dbo.payments'))
    CREATE UNIQUE INDEX UX_payments_provider_order_ref ON dbo.payments(provider_order_ref) WHERE provider_order_ref IS NOT NULL;

IF OBJECT_ID('dbo.payment_provider_events', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.payment_provider_events (
        event_key NVARCHAR(160) NOT NULL,
        provider_transaction_id NVARCHAR(100) NOT NULL,
        payment_id INT NOT NULL,
        order_id INT NOT NULL,
        event_status NVARCHAR(20) NOT NULL,
        processed_at DATETIME2(0) NOT NULL CONSTRAINT DF_payment_provider_events_processed_at DEFAULT (SYSDATETIME()),
        CONSTRAINT PK_payment_provider_events PRIMARY KEY (event_key),
        CONSTRAINT FK_payment_provider_events_payment FOREIGN KEY (payment_id) REFERENCES dbo.payments(payment_id),
        CONSTRAINT FK_payment_provider_events_order FOREIGN KEY (order_id) REFERENCES dbo.orders(order_id),
        CONSTRAINT CK_payment_provider_events_status CHECK (event_status IN (N'Pending', N'Paid', N'Failed', N'Refunded'))
    );
END;

COMMIT TRANSACTION;
GO
