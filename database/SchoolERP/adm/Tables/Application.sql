CREATE TABLE [adm].[Application] (
    [Id]                BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]          INT            NOT NULL,
    [AcademicYearId]    INT            NOT NULL,
    [EnquiryId]         BIGINT         NULL,
    [ApplicationNo]     NVARCHAR (40)  NOT NULL,
    [FirstName]         NVARCHAR (MAX) NOT NULL,
    [LastName]          NVARCHAR (MAX) NULL,
    [DateOfBirth]       DATE           NOT NULL,
    [Gender]            TINYINT        NULL,
    [GuardianName]      NVARCHAR (MAX) NOT NULL,
    [Phone]             NVARCHAR (MAX) NOT NULL,
    [Email]             NVARCHAR (MAX) NULL,
    [ProgramId]         BIGINT         NOT NULL,
    [Status]            TINYINT        NOT NULL,
    [AdmittedStudentId] BIGINT         NULL,
    [Remarks]           NVARCHAR (MAX) NULL,
    [TenantId]          INT            NOT NULL,
    [CreatedAt]         DATETIME2 (7)  NOT NULL,
    [CreatedBy]         BIGINT         NULL,
    [ModifiedAt]        DATETIME2 (7)  NULL,
    [ModifiedBy]        BIGINT         NULL,
    [IsDeleted]         BIT            NOT NULL,
    [RowVersion]        ROWVERSION     NOT NULL,
    CONSTRAINT [PK_Application] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Application_TenantId_ApplicationNo]
    ON [adm].[Application]([TenantId] ASC, [ApplicationNo] ASC);

