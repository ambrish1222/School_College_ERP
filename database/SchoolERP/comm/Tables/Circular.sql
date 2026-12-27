CREATE TABLE [comm].[Circular] (
    [Id]          BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]    INT            NULL,
    [Title]       NVARCHAR (MAX) NOT NULL,
    [Body]        NVARCHAR (MAX) NOT NULL,
    [Audience]    NVARCHAR (MAX) NOT NULL,
    [ProgramId]   BIGINT         NULL,
    [SectionId]   BIGINT         NULL,
    [PublishedAt] DATETIME2 (7)  NOT NULL,
    [IsPublished] BIT            NOT NULL,
    [TenantId]    INT            NOT NULL,
    [CreatedAt]   DATETIME2 (7)  NOT NULL,
    [CreatedBy]   BIGINT         NULL,
    [ModifiedAt]  DATETIME2 (7)  NULL,
    [ModifiedBy]  BIGINT         NULL,
    [IsDeleted]   BIT            NOT NULL,
    [RowVersion]  ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Circular] PRIMARY KEY CLUSTERED ([Id] ASC)
);

