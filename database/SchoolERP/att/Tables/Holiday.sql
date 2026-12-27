CREATE TABLE [att].[Holiday] (
    [Id]          BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]    INT            NOT NULL,
    [Date]        DATE           NOT NULL,
    [Name]        NVARCHAR (MAX) NOT NULL,
    [Description] NVARCHAR (MAX) NULL,
    [TenantId]    INT            NOT NULL,
    [CreatedAt]   DATETIME2 (7)  NOT NULL,
    [CreatedBy]   BIGINT         NULL,
    [ModifiedAt]  DATETIME2 (7)  NULL,
    [ModifiedBy]  BIGINT         NULL,
    [IsDeleted]   BIT            NOT NULL,
    [RowVersion]  ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Holiday] PRIMARY KEY CLUSTERED ([Id] ASC)
);

