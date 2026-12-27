-- SchoolERP Starter & Reference Schema Script (Microsoft SQL Server)
-- Note: EF Core AppDbContext manages migrations/EnsureCreated.
-- This script mirrors the multi-schema layout (core, adm, sis, fee, att, tt, comm) for DBAs and review.

IF DB_ID('SchoolERP') IS NULL
    CREATE DATABASE SchoolERP;
GO
USE SchoolERP;
GO

IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'core') EXEC('CREATE SCHEMA core');
IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'adm')  EXEC('CREATE SCHEMA adm');
IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'sis')  EXEC('CREATE SCHEMA sis');
IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'fee')  EXEC('CREATE SCHEMA fee');
IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'att')  EXEC('CREATE SCHEMA att');
IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'tt')   EXEC('CREATE SCHEMA tt');
IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = 'comm') EXEC('CREATE SCHEMA comm');
GO

-- Core reference tables
IF OBJECT_ID('core.Tenant', 'U') IS NULL
CREATE TABLE core.Tenant (
    Id INT IDENTITY PRIMARY KEY,
    Name NVARCHAR(200) NOT NULL,
    Code VARCHAR(30) NOT NULL UNIQUE,
    InstitutionType TINYINT NOT NULL DEFAULT 1, -- 1 School, 2 College, 3 University
    Email NVARCHAR(256) NULL,
    Phone VARCHAR(30) NULL,
    Address NVARCHAR(400) NULL,
    City NVARCHAR(100) NULL,
    State NVARCHAR(100) NULL,
    LogoUrl NVARCHAR(500) NULL,
    SubscriptionPlan VARCHAR(30) NOT NULL DEFAULT 'Basic',
    SubscriptionStartDate DATETIME2 NULL,
    SubscriptionEndDate DATETIME2 NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    ModifiedAt DATETIME2 NULL
);
GO

IF OBJECT_ID('core.Campus', 'U') IS NULL
CREATE TABLE core.Campus (
    Id INT IDENTITY PRIMARY KEY,
    TenantId INT NOT NULL REFERENCES core.Tenant(Id),
    Name NVARCHAR(200) NOT NULL,
    Code VARCHAR(30) NOT NULL,
    Address NVARCHAR(400) NULL,
    Phone VARCHAR(30) NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Campus UNIQUE (TenantId, Code)
);
GO

IF OBJECT_ID('core.AcademicYear', 'U') IS NULL
CREATE TABLE core.AcademicYear (
    Id INT IDENTITY PRIMARY KEY,
    TenantId INT NOT NULL REFERENCES core.Tenant(Id),
    Name VARCHAR(20) NOT NULL,
    StartDate DATE NOT NULL,
    EndDate DATE NOT NULL,
    IsCurrent BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_AcademicYear UNIQUE (TenantId, Name),
    CONSTRAINT CK_AcademicYear CHECK (EndDate > StartDate)
);
GO
