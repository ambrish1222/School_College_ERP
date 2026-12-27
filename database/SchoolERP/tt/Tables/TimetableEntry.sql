CREATE TABLE [tt].[TimetableEntry] (
    [Id]             BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]       INT            NOT NULL,
    [AcademicYearId] INT            NOT NULL,
    [SectionId]      BIGINT         NOT NULL,
    [SubjectId]      BIGINT         NOT NULL,
    [FacultyUserId]  BIGINT         NULL,
    [DayOfWeek]      TINYINT        NOT NULL,
    [PeriodId]       BIGINT         NOT NULL,
    [RoomNo]         NVARCHAR (MAX) NULL,
    [TenantId]       INT            NOT NULL,
    [CreatedAt]      DATETIME2 (7)  NOT NULL,
    [CreatedBy]      BIGINT         NULL,
    [ModifiedAt]     DATETIME2 (7)  NULL,
    [ModifiedBy]     BIGINT         NULL,
    [IsDeleted]      BIT            NOT NULL,
    [RowVersion]     ROWVERSION     NOT NULL,
    CONSTRAINT [PK_TimetableEntry] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE NONCLUSTERED INDEX [IX_TimetableEntry_TenantId_SectionId_DayOfWeek_PeriodId]
    ON [tt].[TimetableEntry]([TenantId] ASC, [SectionId] ASC, [DayOfWeek] ASC, [PeriodId] ASC);

