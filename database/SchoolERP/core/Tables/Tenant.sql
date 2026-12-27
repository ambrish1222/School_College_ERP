CREATE TABLE [core].[Tenant] (
    [Id]                    INT            IDENTITY (1, 1) NOT NULL,
    [Name]                  NVARCHAR (200) NOT NULL,
    [Code]                  NVARCHAR (30)  NOT NULL,
    [InstitutionType]       TINYINT        NOT NULL,
    [Email]                 NVARCHAR (MAX) NULL,
    [Phone]                 NVARCHAR (MAX) NULL,
    [Address]               NVARCHAR (MAX) NULL,
    [City]                  NVARCHAR (MAX) NULL,
    [State]                 NVARCHAR (MAX) NULL,
    [LogoUrl]               NVARCHAR (MAX) NULL,
    [SubscriptionPlan]      NVARCHAR (30)  DEFAULT (N'Basic') NOT NULL,
    [SubscriptionStartDate] DATETIME2 (7)  NULL,
    [SubscriptionEndDate]   DATETIME2 (7)  NULL,
    [IsActive]              BIT            NOT NULL,
    [CreatedAt]             DATETIME2 (7)  NOT NULL,
    [ModifiedAt]            DATETIME2 (7)  NULL,
    CONSTRAINT [PK_Tenant] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Tenant_Code]
    ON [core].[Tenant]([Code] ASC);

