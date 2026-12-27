CREATE TABLE [fee].[StudentDemand] (
    [Id]               BIGINT          IDENTITY (1, 1) NOT NULL,
    [StudentId]        BIGINT          NOT NULL,
    [AcademicYearId]   INT             NOT NULL,
    [FeeHeadId]        BIGINT          NOT NULL,
    [TermLabel]        NVARCHAR (MAX)  NULL,
    [Amount]           DECIMAL (18, 2) NOT NULL,
    [ConcessionAmount] DECIMAL (18, 2) NOT NULL,
    [PaidAmount]       DECIMAL (18, 2) NOT NULL,
    [DueDate]          DATE            NOT NULL,
    [Status]           TINYINT         NOT NULL,
    [TenantId]         INT             NOT NULL,
    [CreatedAt]        DATETIME2 (7)   NOT NULL,
    [CreatedBy]        BIGINT          NULL,
    [ModifiedAt]       DATETIME2 (7)   NULL,
    [ModifiedBy]       BIGINT          NULL,
    [IsDeleted]        BIT             NOT NULL,
    [RowVersion]       ROWVERSION      NOT NULL,
    CONSTRAINT [PK_StudentDemand] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE NONCLUSTERED INDEX [IX_StudentDemand_TenantId_StudentId_Status]
    ON [fee].[StudentDemand]([TenantId] ASC, [StudentId] ASC, [Status] ASC);

