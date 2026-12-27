CREATE TABLE [sis].[Guardian] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [FullName]   NVARCHAR (MAX) NOT NULL,
    [Relation]   NVARCHAR (MAX) NOT NULL,
    [Phone]      NVARCHAR (MAX) NOT NULL,
    [Email]      NVARCHAR (MAX) NULL,
    [Occupation] NVARCHAR (MAX) NULL,
    [UserId]     BIGINT         NULL,
    [TenantId]   INT            NOT NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    [CreatedBy]  BIGINT         NULL,
    [ModifiedAt] DATETIME2 (7)  NULL,
    [ModifiedBy] BIGINT         NULL,
    [IsDeleted]  BIT            NOT NULL,
    [RowVersion] ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Guardian] PRIMARY KEY CLUSTERED ([Id] ASC)
);

