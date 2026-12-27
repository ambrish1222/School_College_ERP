CREATE TABLE [sis].[StudentGuardian] (
    [Id]         BIGINT        IDENTITY (1, 1) NOT NULL,
    [StudentId]  BIGINT        NOT NULL,
    [GuardianId] BIGINT        NOT NULL,
    [IsPrimary]  BIT           NOT NULL,
    [TenantId]   INT           NOT NULL,
    [CreatedAt]  DATETIME2 (7) NOT NULL,
    [CreatedBy]  BIGINT        NULL,
    [ModifiedAt] DATETIME2 (7) NULL,
    [ModifiedBy] BIGINT        NULL,
    [IsDeleted]  BIT           NOT NULL,
    [RowVersion] ROWVERSION    NOT NULL,
    CONSTRAINT [PK_StudentGuardian] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_StudentGuardian_Guardian_GuardianId] FOREIGN KEY ([GuardianId]) REFERENCES [sis].[Guardian] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_StudentGuardian_Student_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [sis].[Student] ([Id]) ON DELETE CASCADE
);


GO
CREATE NONCLUSTERED INDEX [IX_StudentGuardian_StudentId]
    ON [sis].[StudentGuardian]([StudentId] ASC);


GO
CREATE NONCLUSTERED INDEX [IX_StudentGuardian_GuardianId]
    ON [sis].[StudentGuardian]([GuardianId] ASC);

