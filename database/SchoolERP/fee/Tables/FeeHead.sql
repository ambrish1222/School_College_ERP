CREATE TABLE [fee].[FeeHead] (
    [Id]          BIGINT         IDENTITY (1, 1) NOT NULL,
    [Name]        NVARCHAR (MAX) NOT NULL,
    [Code]        NVARCHAR (450) NOT NULL,
    [IsRecurring] BIT            NOT NULL,
    [IsActive]    BIT            NOT NULL,
    [TenantId]    INT            NOT NULL,
    [CreatedAt]   DATETIME2 (7)  NOT NULL,
    [CreatedBy]   BIGINT         NULL,
    [ModifiedAt]  DATETIME2 (7)  NULL,
    [ModifiedBy]  BIGINT         NULL,
    [IsDeleted]   BIT            NOT NULL,
    [RowVersion]  ROWVERSION     NOT NULL,
    CONSTRAINT [PK_FeeHead] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_FeeHead_TenantId_Code]
    ON [fee].[FeeHead]([TenantId] ASC, [Code] ASC);

