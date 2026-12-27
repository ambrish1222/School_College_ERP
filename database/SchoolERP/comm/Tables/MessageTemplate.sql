CREATE TABLE [comm].[MessageTemplate] (
    [Id]            BIGINT         IDENTITY (1, 1) NOT NULL,
    [Name]          NVARCHAR (MAX) NOT NULL,
    [Channel]       NVARCHAR (MAX) NOT NULL,
    [Subject]       NVARCHAR (MAX) NULL,
    [Body]          NVARCHAR (MAX) NOT NULL,
    [DltTemplateId] NVARCHAR (MAX) NULL,
    [TenantId]      INT            NOT NULL,
    [CreatedAt]     DATETIME2 (7)  NOT NULL,
    [CreatedBy]     BIGINT         NULL,
    [ModifiedAt]    DATETIME2 (7)  NULL,
    [ModifiedBy]    BIGINT         NULL,
    [IsDeleted]     BIT            NOT NULL,
    [RowVersion]    ROWVERSION     NOT NULL,
    CONSTRAINT [PK_MessageTemplate] PRIMARY KEY CLUSTERED ([Id] ASC)
);

