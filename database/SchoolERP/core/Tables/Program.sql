CREATE TABLE [core].[Program] (
    [Id]           BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]     INT            NOT NULL,
    [DepartmentId] BIGINT         NULL,
    [Name]         NVARCHAR (MAX) NOT NULL,
    [Code]         NVARCHAR (450) NOT NULL,
    [SortOrder]    INT            NOT NULL,
    [IsActive]     BIT            NOT NULL,
    [TenantId]     INT            NOT NULL,
    [CreatedAt]    DATETIME2 (7)  NOT NULL,
    [CreatedBy]    BIGINT         NULL,
    [ModifiedAt]   DATETIME2 (7)  NULL,
    [ModifiedBy]   BIGINT         NULL,
    [IsDeleted]    BIT            NOT NULL,
    [RowVersion]   ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Program] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Program_TenantId_Code]
    ON [core].[Program]([TenantId] ASC, [Code] ASC);

