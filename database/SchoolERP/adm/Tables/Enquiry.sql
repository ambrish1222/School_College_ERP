CREATE TABLE [adm].[Enquiry] (
    [Id]               BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]         INT            NOT NULL,
    [AcademicYearId]   INT            NOT NULL,
    [EnquiryNo]        NVARCHAR (40)  NOT NULL,
    [StudentName]      NVARCHAR (150) NOT NULL,
    [GuardianName]     NVARCHAR (MAX) NOT NULL,
    [Phone]            NVARCHAR (20)  NOT NULL,
    [Email]            NVARCHAR (MAX) NULL,
    [ProgramId]        BIGINT         NULL,
    [LeadSourceId]     BIGINT         NULL,
    [AssignedToUserId] BIGINT         NULL,
    [Status]           TINYINT        NOT NULL,
    [Notes]            NVARCHAR (MAX) NULL,
    [NextFollowUpDate] DATETIME2 (7)  NULL,
    [TenantId]         INT            NOT NULL,
    [CreatedAt]        DATETIME2 (7)  NOT NULL,
    [CreatedBy]        BIGINT         NULL,
    [ModifiedAt]       DATETIME2 (7)  NULL,
    [ModifiedBy]       BIGINT         NULL,
    [IsDeleted]        BIT            NOT NULL,
    [RowVersion]       ROWVERSION     NOT NULL,
    [LostReason]       NVARCHAR (MAX) NULL,
    CONSTRAINT [PK_Enquiry] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Enquiry_TenantId_EnquiryNo]
    ON [adm].[Enquiry]([TenantId] ASC, [EnquiryNo] ASC);

