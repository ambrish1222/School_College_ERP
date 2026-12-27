CREATE TABLE [core].[Term] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [ProgramId]  BIGINT         NOT NULL,
    [Name]       NVARCHAR (MAX) NOT NULL,
    [SortOrder]  INT            NOT NULL,
    [TenantId]   INT            NOT NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    [CreatedBy]  BIGINT         NULL,
    [ModifiedAt] DATETIME2 (7)  NULL,
    [ModifiedBy] BIGINT         NULL,
    [IsDeleted]  BIT            NOT NULL,
    [RowVersion] ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Term] PRIMARY KEY CLUSTERED ([Id] ASC)
);

