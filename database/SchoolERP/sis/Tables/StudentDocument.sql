CREATE TABLE [sis].[StudentDocument] (
    [Id]                 BIGINT          IDENTITY (1, 1) NOT NULL,
    [StudentId]          BIGINT          NOT NULL,
    [DocumentType]       NVARCHAR (120)  NOT NULL,
    [FilePath]           NVARCHAR (MAX)  NULL,
    [VerificationStatus] TINYINT         NOT NULL,
    [Remarks]            NVARCHAR (MAX)  NULL,
    [TenantId]           INT             NOT NULL,
    [CreatedAt]          DATETIME2 (7)   NOT NULL,
    [CreatedBy]          BIGINT          NULL,
    [ModifiedAt]         DATETIME2 (7)   NULL,
    [ModifiedBy]         BIGINT          NULL,
    [IsDeleted]          BIT             NOT NULL,
    [RowVersion]         VARBINARY (MAX) DEFAULT (0x) NOT NULL,
    PRIMARY KEY CLUSTERED ([Id] ASC)
);

