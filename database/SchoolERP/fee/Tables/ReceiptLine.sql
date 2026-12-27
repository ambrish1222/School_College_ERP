CREATE TABLE [fee].[ReceiptLine] (
    [Id]              BIGINT          IDENTITY (1, 1) NOT NULL,
    [ReceiptId]       BIGINT          NOT NULL,
    [StudentDemandId] BIGINT          NOT NULL,
    [FeeHeadId]       BIGINT          NOT NULL,
    [Amount]          DECIMAL (18, 2) NOT NULL,
    [TenantId]        INT             NOT NULL,
    [CreatedAt]       DATETIME2 (7)   NOT NULL,
    [CreatedBy]       BIGINT          NULL,
    [ModifiedAt]      DATETIME2 (7)   NULL,
    [ModifiedBy]      BIGINT          NULL,
    [IsDeleted]       BIT             NOT NULL,
    [RowVersion]      ROWVERSION      NOT NULL,
    CONSTRAINT [PK_ReceiptLine] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_ReceiptLine_Receipt_ReceiptId] FOREIGN KEY ([ReceiptId]) REFERENCES [fee].[Receipt] ([Id]) ON DELETE CASCADE
);


GO
CREATE NONCLUSTERED INDEX [IX_ReceiptLine_ReceiptId]
    ON [fee].[ReceiptLine]([ReceiptId] ASC);

