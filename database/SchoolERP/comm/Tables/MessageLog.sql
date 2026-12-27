CREATE TABLE [comm].[MessageLog] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [Channel]    NVARCHAR (MAX) NOT NULL,
    [Recipient]  NVARCHAR (MAX) NOT NULL,
    [Subject]    NVARCHAR (MAX) NULL,
    [Body]       NVARCHAR (MAX) NOT NULL,
    [Status]     NVARCHAR (MAX) NOT NULL,
    [SentAt]     DATETIME2 (7)  NOT NULL,
    [TenantId]   INT            NOT NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    [CreatedBy]  BIGINT         NULL,
    [ModifiedAt] DATETIME2 (7)  NULL,
    [ModifiedBy] BIGINT         NULL,
    [IsDeleted]  BIT            NOT NULL,
    [RowVersion] ROWVERSION     NOT NULL,
    CONSTRAINT [PK_MessageLog] PRIMARY KEY CLUSTERED ([Id] ASC)
);

