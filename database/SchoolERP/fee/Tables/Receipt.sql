CREATE TABLE [fee].[Receipt] (
    [Id]           BIGINT          IDENTITY (1, 1) NOT NULL,
    [CampusId]     INT             NOT NULL,
    [StudentId]    BIGINT          NOT NULL,
    [ReceiptNo]    NVARCHAR (40)   NOT NULL,
    [ReceiptDate]  DATETIME2 (7)   NOT NULL,
    [PaymentMode]  TINYINT         NOT NULL,
    [ReferenceNo]  NVARCHAR (MAX)  NULL,
    [TotalAmount]  DECIMAL (18, 2) NOT NULL,
    [Remarks]      NVARCHAR (MAX)  NULL,
    [IsCancelled]  BIT             NOT NULL,
    [CancelReason] NVARCHAR (MAX)  NULL,
    [CancelledAt]  DATETIME2 (7)   NULL,
    [TenantId]     INT             NOT NULL,
    [CreatedAt]    DATETIME2 (7)   NOT NULL,
    [CreatedBy]    BIGINT          NULL,
    [ModifiedAt]   DATETIME2 (7)   NULL,
    [ModifiedBy]   BIGINT          NULL,
    [IsDeleted]    BIT             NOT NULL,
    [RowVersion]   ROWVERSION      NOT NULL,
    CONSTRAINT [PK_Receipt] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Receipt_TenantId_ReceiptNo]
    ON [fee].[Receipt]([TenantId] ASC, [ReceiptNo] ASC);

