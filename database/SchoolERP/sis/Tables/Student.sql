CREATE TABLE [sis].[Student] (
    [Id]                    BIGINT         IDENTITY (1, 1) NOT NULL,
    [CampusId]              INT            NOT NULL,
    [AdmissionNo]           NVARCHAR (40)  NOT NULL,
    [FirstName]             NVARCHAR (100) NOT NULL,
    [LastName]              NVARCHAR (100) NULL,
    [DateOfBirth]           DATE           NOT NULL,
    [Gender]                TINYINT        NULL,
    [Mobile]                NVARCHAR (MAX) NULL,
    [Email]                 NVARCHAR (MAX) NULL,
    [Address]               NVARCHAR (MAX) NULL,
    [BloodGroup]            NVARCHAR (MAX) NULL,
    [AdmissionDate]         DATE           NOT NULL,
    [Status]                TINYINT        NOT NULL,
    [TenantId]              INT            NOT NULL,
    [CreatedAt]             DATETIME2 (7)  NOT NULL,
    [CreatedBy]             BIGINT         NULL,
    [ModifiedAt]            DATETIME2 (7)  NULL,
    [ModifiedBy]            BIGINT         NULL,
    [IsDeleted]             BIT            NOT NULL,
    [RowVersion]            ROWVERSION     NOT NULL,
    [Category]              NVARCHAR (40)  NULL,
    [PhotoUrl]              NVARCHAR (MAX) NULL,
    [ApplicationId]         BIGINT         NULL,
    [ApaarId]               NVARCHAR (40)  NULL,
    [UdisePen]              NVARCHAR (40)  NULL,
    [DirectAdmissionReason] NVARCHAR (MAX) NULL,
    CONSTRAINT [PK_Student] PRIMARY KEY CLUSTERED ([Id] ASC)
);




GO
CREATE NONCLUSTERED INDEX [IX_Student_TenantId_CampusId_Status]
    ON [sis].[Student]([TenantId] ASC, [CampusId] ASC, [Status] ASC);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Student_TenantId_AdmissionNo]
    ON [sis].[Student]([TenantId] ASC, [AdmissionNo] ASC);

