CREATE TABLE [core].[Subject] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [ProgramId]  BIGINT         NULL,
    [Name]       NVARCHAR (MAX) NOT NULL,
    [Code]       NVARCHAR (450) NOT NULL,
    [IsElective] BIT            NOT NULL,
    [IsActive]   BIT            NOT NULL,
    [TenantId]   INT            NOT NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    [CreatedBy]  BIGINT         NULL,
    [ModifiedAt] DATETIME2 (7)  NULL,
    [ModifiedBy] BIGINT         NULL,
    [IsDeleted]  BIT            NOT NULL,
    [RowVersion] ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Subject] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Subject_TenantId_Code]
    ON [core].[Subject]([TenantId] ASC, [Code] ASC);

