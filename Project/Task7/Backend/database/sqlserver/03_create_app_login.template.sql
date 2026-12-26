/*
  OPTIONAL first-time setup template for the Node.js application login.
  Replace the password placeholder before running.
  Do not run this if peakfit_app already exists and is working.
*/
USE [master];
GO
IF SUSER_ID(N'peakfit_app') IS NULL
BEGIN
    CREATE LOGIN [peakfit_app]
    WITH PASSWORD = N'REPLACE_WITH_A_UNIQUE_STRONG_PASSWORD_2026!',
         CHECK_POLICY = ON,
         CHECK_EXPIRATION = OFF;
END;
GO
USE [PeakFit_Sports];
GO
IF USER_ID(N'peakfit_app') IS NULL
BEGIN
    CREATE USER [peakfit_app] FOR LOGIN [peakfit_app];
END;
GO
ALTER ROLE [db_datareader] ADD MEMBER [peakfit_app];
ALTER ROLE [db_datawriter] ADD MEMBER [peakfit_app];
GO
