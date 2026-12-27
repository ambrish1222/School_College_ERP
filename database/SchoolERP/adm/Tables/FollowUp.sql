CREATE TABLE [adm].[FollowUp] (
    [Id]               BIGINT         IDENTITY (1, 1) NOT NULL,
    [EnquiryId]        BIGINT         NOT NULL,
    [FollowUpDate]     DATETIME2 (7)  NOT NULL,
    [Mode]             NVARCHAR (MAX) NOT NULL,
    [Notes]            NVARCHAR (MAX) NOT NULL,
    [NextFollowUpDate] DATETIME2 (7)  NULL,
    [TenantId]         INT            NOT NULL,
    [CreatedAt]        DATETIME2 (7)  NOT NULL,
    [CreatedBy]        BIGINT         NULL,
    [ModifiedAt]       DATETIME2 (7)  NULL,
    [ModifiedBy]       BIGINT         NULL,
    [IsDeleted]        BIT            NOT NULL,
    [RowVersion]       ROWVERSION     NOT NULL,
    [Outcome]          NVARCHAR (MAX) NULL,
    CONSTRAINT [PK_FollowUp] PRIMARY KEY CLUSTERED ([Id] ASC)
);

