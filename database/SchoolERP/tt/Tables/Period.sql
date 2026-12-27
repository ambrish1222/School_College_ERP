CREATE TABLE [tt].[Period] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]   INT            NOT NULL,
    [PeriodNo]   INT            NOT NULL,
    [Name]       NVARCHAR (MAX) NOT NULL,
    [StartTime]  TIME (7)       NOT NULL,
    [EndTime]    TIME (7)       NOT NULL,
    [IsBreak]    BIT            NOT NULL,
    [TenantId]   INT            NOT NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    [CreatedBy]  BIGINT         NULL,
    [ModifiedAt] DATETIME2 (7)  NULL,
    [ModifiedBy] BIGINT         NULL,
    [IsDeleted]  BIT            NOT NULL,
    [RowVersion] ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Period] PRIMARY KEY CLUSTERED ([Id] ASC)
);

