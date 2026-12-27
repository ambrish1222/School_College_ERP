CREATE TABLE [fee].[FeeStructureLine] (
    [Id]             BIGINT          IDENTITY (1, 1) NOT NULL,
    [FeeStructureId] BIGINT          NOT NULL,
    [FeeHeadId]      BIGINT          NOT NULL,
    [TermLabel]      NVARCHAR (MAX)  NULL,
    [Amount]         DECIMAL (18, 2) NOT NULL,
    [DueDate]        DATE            NOT NULL,
    [TenantId]       INT             NOT NULL,
    [CreatedAt]      DATETIME2 (7)   NOT NULL,
    [CreatedBy]      BIGINT          NULL,
    [ModifiedAt]     DATETIME2 (7)   NULL,
    [ModifiedBy]     BIGINT          NULL,
    [IsDeleted]      BIT             NOT NULL,
    [RowVersion]     ROWVERSION      NOT NULL,
    CONSTRAINT [PK_FeeStructureLine] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_FeeStructureLine_FeeHead_FeeHeadId] FOREIGN KEY ([FeeHeadId]) REFERENCES [fee].[FeeHead] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_FeeStructureLine_FeeStructure_FeeStructureId] FOREIGN KEY ([FeeStructureId]) REFERENCES [fee].[FeeStructure] ([Id]) ON DELETE CASCADE
);


GO
CREATE NONCLUSTERED INDEX [IX_FeeStructureLine_FeeStructureId]
    ON [fee].[FeeStructureLine]([FeeStructureId] ASC);


GO
CREATE NONCLUSTERED INDEX [IX_FeeStructureLine_FeeHeadId]
    ON [fee].[FeeStructureLine]([FeeHeadId] ASC);

