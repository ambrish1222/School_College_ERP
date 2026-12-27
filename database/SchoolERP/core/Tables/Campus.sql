CREATE TABLE [core].[Campus] (
    [Id]        INT            IDENTITY (1, 1) NOT NULL,
    [TenantId]  INT            NOT NULL,
    [Name]      NVARCHAR (200) NOT NULL,
    [Code]      NVARCHAR (30)  NOT NULL,
    [Address]   NVARCHAR (MAX) NULL,
    [Phone]     NVARCHAR (MAX) NULL,
    [IsActive]  BIT            NOT NULL,
    [CreatedAt] DATETIME2 (7)  NOT NULL,
    CONSTRAINT [PK_Campus] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_Campus_Tenant_TenantId] FOREIGN KEY ([TenantId]) REFERENCES [core].[Tenant] ([Id]) ON DELETE CASCADE
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Campus_TenantId_Code]
    ON [core].[Campus]([TenantId] ASC, [Code] ASC);

