USE [PeakFit_Sports];
GO
SELECT COUNT(*) AS total_tables
FROM sys.tables
WHERE schema_id = SCHEMA_ID(N'dbo');
GO
SELECT t.name AS table_name, SUM(p.rows) AS total_rows
FROM sys.tables AS t
JOIN sys.partitions AS p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
WHERE t.schema_id = SCHEMA_ID(N'dbo')
GROUP BY t.name
ORDER BY t.name;
GO
SELECT
    DB_NAME() AS database_name,
    SUSER_SNAME() AS server_login,
    USER_NAME() AS database_user,
    @@SPID AS session_id;
GO
