CREATE TABLE [adm].[StatusHistory] (
    [Id]              BIGINT          IDENTITY (1, 1) NOT NULL,
    [EntityType]      NVARCHAR (MAX)  NOT NULL,
    [EntityId]        BIGINT          NOT NULL,
    [FromStatus]      NVARCHAR (MAX)  NULL,
    [ToStatus]        NVARCHAR (MAX)  NOT NULL,
    [ChangedByUserId] BIGINT          NULL,
    [ChangedByName]   NVARCHAR (MAX)  NULL,
    [ChangedOn]       DATETIME2 (7)   NOT NULL,
    [Notes]           NVARCHAR (MAX)  NULL,
    [TenantId]        INT             NOT NULL,
    [CreatedAt]       DATETIME2 (7)   NOT NULL,
    [CreatedBy]       BIGINT          NULL,
    [ModifiedAt]      DATETIME2 (7)   NULL,
    [ModifiedBy]      BIGINT          NULL,
    [IsDeleted]       BIT             NOT NULL,
    [RowVersion]      VARBINARY (MAX) DEFAULT (0x) NOT NULL,
    PRIMARY KEY CLUSTERED ([Id] ASC)
);

