CREATE TABLE [core].[AcademicYear] (
    [Id]        INT           IDENTITY (1, 1) NOT NULL,
    [TenantId]  INT           NOT NULL,
    [Name]      NVARCHAR (20) NOT NULL,
    [StartDate] DATE          NOT NULL,
    [EndDate]   DATE          NOT NULL,
    [IsCurrent] BIT           NOT NULL,
    [CreatedAt] DATETIME2 (7) NOT NULL,
    CONSTRAINT [PK_AcademicYear] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_AcademicYear_TenantId_Name]
    ON [core].[AcademicYear]([TenantId] ASC, [Name] ASC);

