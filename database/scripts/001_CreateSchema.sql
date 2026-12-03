/*
    Rivhit Attendance - Initial database schema
    Step 001: Tenants only
    Run this script against RivhitAttendanceDb using SSMS.
    Add subsequent initial tables to this file before the first release.
*/

USE [RivhitAttendanceDb];
GO

IF OBJECT_ID(N'dbo.Tenants', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Tenants
    (
        Id BIGINT IDENTITY(1,1) NOT NULL,
        Name NVARCHAR(200) NOT NULL,
        IsActive BIT NOT NULL
            CONSTRAINT DF_Tenants_IsActive DEFAULT (1),

        CONSTRAINT PK_Tenants PRIMARY KEY (Id)
    );
END;
GO
