CREATE TABLE [sis].[StudentStatusHistory] (
    [Id]              BIGINT          IDENTITY (1, 1) NOT NULL,
    [StudentId]       BIGINT          NOT NULL,
    [FromStatus]      NVARCHAR (40)   NULL,
    [ToStatus]        NVARCHAR (40)   NOT NULL,
    [Reason]          NVARCHAR (MAX)  NULL,
    [ChangedByUserId] BIGINT          NULL,
    [ChangedByName]   NVARCHAR (MAX)  NULL,
    [ChangedOn]       DATETIME2 (7)   NOT NULL,
    [TenantId]        INT             NOT NULL,
    [CreatedAt]       DATETIME2 (7)   NOT NULL,
    [CreatedBy]       BIGINT          NULL,
    [ModifiedAt]      DATETIME2 (7)   NULL,
    [ModifiedBy]      BIGINT          NULL,
    [IsDeleted]       BIT             NOT NULL,
    [RowVersion]      VARBINARY (MAX) DEFAULT (0x) NOT NULL,
    PRIMARY KEY CLUSTERED ([Id] ASC)
);

