/*
  PeakFit Sports - create the SQL Server database.
  Run once in SSMS while connected to the target SQL Server instance.
*/
IF DB_ID(N'PeakFit_Sports') IS NULL
BEGIN
    CREATE DATABASE [PeakFit_Sports];
    PRINT N'Database PeakFit_Sports created.';
END
ELSE
BEGIN
    PRINT N'Database PeakFit_Sports already exists; no changes made.';
END;
GO
