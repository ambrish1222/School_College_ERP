CREATE TABLE [att].[AttendanceSession] (
    [Id]             BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]       INT            NOT NULL,
    [AcademicYearId] INT            NOT NULL,
    [SectionId]      BIGINT         NOT NULL,
    [SubjectId]      BIGINT         NULL,
    [Date]           DATE           NOT NULL,
    [PeriodNo]       INT            NULL,
    [MarkedByUserId] BIGINT         NULL,
    [TenantId]       INT            NOT NULL,
    [CreatedAt]      DATETIME2 (7)  NOT NULL,
    [CreatedBy]      BIGINT         NULL,
    [ModifiedAt]     DATETIME2 (7)  NULL,
    [ModifiedBy]     BIGINT         NULL,
    [IsDeleted]      BIT            NOT NULL,
    [RowVersion]     ROWVERSION     NOT NULL,
    [MarkedByName]   NVARCHAR (150) NULL,
    [MarkedOn]       DATETIME2 (7)  NULL,
    [IsLocked]       BIT            DEFAULT ((0)) NOT NULL,
    CONSTRAINT [PK_AttendanceSession] PRIMARY KEY CLUSTERED ([Id] ASC)
);




GO
CREATE NONCLUSTERED INDEX [IX_AttendanceSession_TenantId_SectionId_Date]
    ON [att].[AttendanceSession]([TenantId] ASC, [SectionId] ASC, [Date] ASC);

