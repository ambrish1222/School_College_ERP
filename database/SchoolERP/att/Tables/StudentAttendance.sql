CREATE TABLE [att].[StudentAttendance] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [SessionId]  BIGINT         NOT NULL,
    [StudentId]  BIGINT         NOT NULL,
    [Status]     TINYINT        NOT NULL,
    [Remarks]    NVARCHAR (MAX) NULL,
    [TenantId]   INT            NOT NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    [CreatedBy]  BIGINT         NULL,
    [ModifiedAt] DATETIME2 (7)  NULL,
    [ModifiedBy] BIGINT         NULL,
    [IsDeleted]  BIT            NOT NULL,
    [RowVersion] ROWVERSION     NOT NULL,
    CONSTRAINT [PK_StudentAttendance] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_StudentAttendance_AttendanceSession_SessionId] FOREIGN KEY ([SessionId]) REFERENCES [att].[AttendanceSession] ([Id]) ON DELETE CASCADE
);


GO
CREATE NONCLUSTERED INDEX [IX_StudentAttendance_SessionId]
    ON [att].[StudentAttendance]([SessionId] ASC);

