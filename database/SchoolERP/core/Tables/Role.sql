CREATE TABLE [core].[Role] (
    [Id]           BIGINT         IDENTITY (1, 1) NOT NULL,
    [TenantId]     INT            NULL,
    [Name]         NVARCHAR (80)  NOT NULL,
    [Description]  NVARCHAR (MAX) NULL,
    [IsSystemRole] BIT            NOT NULL,
    CONSTRAINT [PK_Role] PRIMARY KEY CLUSTERED ([Id] ASC)
);

