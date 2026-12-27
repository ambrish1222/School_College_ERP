CREATE TABLE [sis].[Enrollment] (
    [Id]             BIGINT         IDENTITY (1, 1) NOT NULL,
    [StudentId]      BIGINT         NOT NULL,
    [CampusId]       INT            NOT NULL,
    [AcademicYearId] INT            NOT NULL,
    [ProgramId]      BIGINT         NOT NULL,
    [TermId]         BIGINT         NULL,
    [SectionId]      BIGINT         NULL,
    [RollNo]         NVARCHAR (MAX) NULL,
    [IsCurrent]      BIT            NOT NULL,
    [TenantId]       INT            NOT NULL,
    [CreatedAt]      DATETIME2 (7)  NOT NULL,
    [CreatedBy]      BIGINT         NULL,
    [ModifiedAt]     DATETIME2 (7)  NULL,
    [ModifiedBy]     BIGINT         NULL,
    [IsDeleted]      BIT            NOT NULL,
    [RowVersion]     ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Enrollment] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_Enrollment_Student_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [sis].[Student] ([Id]) ON DELETE CASCADE
);


GO
CREATE NONCLUSTERED INDEX [IX_Enrollment_TenantId_StudentId_AcademicYearId]
    ON [sis].[Enrollment]([TenantId] ASC, [StudentId] ASC, [AcademicYearId] ASC);


GO
CREATE NONCLUSTERED INDEX [IX_Enrollment_StudentId]
    ON [sis].[Enrollment]([StudentId] ASC);

