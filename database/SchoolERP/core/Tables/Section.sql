CREATE TABLE [core].[Section] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]   INT            NOT NULL,
    [ProgramId]  BIGINT         NOT NULL,
    [Name]       NVARCHAR (MAX) NOT NULL,
    [Capacity]   INT            NOT NULL,
    [RoomNo]     NVARCHAR (MAX) NULL,
    [IsActive]   BIT            NOT NULL,
    [TenantId]   INT            NOT NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    [CreatedBy]  BIGINT         NULL,
    [ModifiedAt] DATETIME2 (7)  NULL,
    [ModifiedBy] BIGINT         NULL,
    [IsDeleted]  BIT            NOT NULL,
    [RowVersion] ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Section] PRIMARY KEY CLUSTERED ([Id] ASC)
);

