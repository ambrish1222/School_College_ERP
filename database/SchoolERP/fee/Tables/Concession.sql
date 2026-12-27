CREATE TABLE [fee].[Concession] (
    [Id]               BIGINT          IDENTITY (1, 1) NOT NULL,
    [StudentId]        BIGINT          NOT NULL,
    [StudentDemandId]  BIGINT          NOT NULL,
    [Amount]           DECIMAL (18, 2) NOT NULL,
    [Reason]           NVARCHAR (MAX)  NOT NULL,
    [Status]           NVARCHAR (MAX)  NOT NULL,
    [ApprovedByUserId] BIGINT          NULL,
    [ApprovedAt]       DATETIME2 (7)   NULL,
    [TenantId]         INT             NOT NULL,
    [CreatedAt]        DATETIME2 (7)   NOT NULL,
    [CreatedBy]        BIGINT          NULL,
    [ModifiedAt]       DATETIME2 (7)   NULL,
    [ModifiedBy]       BIGINT          NULL,
    [IsDeleted]        BIT             NOT NULL,
    [RowVersion]       ROWVERSION      NOT NULL,
    CONSTRAINT [PK_Concession] PRIMARY KEY CLUSTERED ([Id] ASC)
);

