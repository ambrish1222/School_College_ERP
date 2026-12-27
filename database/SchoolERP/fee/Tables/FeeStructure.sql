CREATE TABLE [fee].[FeeStructure] (
    [Id]             BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]       INT            NOT NULL,
    [AcademicYearId] INT            NOT NULL,
    [ProgramId]      BIGINT         NOT NULL,
    [Name]           NVARCHAR (MAX) NOT NULL,
    [IsActive]       BIT            NOT NULL,
    [TenantId]       INT            NOT NULL,
    [CreatedAt]      DATETIME2 (7)  NOT NULL,
    [CreatedBy]      BIGINT         NULL,
    [ModifiedAt]     DATETIME2 (7)  NULL,
    [ModifiedBy]     BIGINT         NULL,
    [IsDeleted]      BIT            NOT NULL,
    [RowVersion]     ROWVERSION     NOT NULL,
    CONSTRAINT [PK_FeeStructure] PRIMARY KEY CLUSTERED ([Id] ASC)
);

