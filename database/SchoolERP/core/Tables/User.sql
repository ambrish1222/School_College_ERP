CREATE TABLE [core].[User] (
    [Id]           BIGINT         IDENTITY (1, 1) NOT NULL,
    [TenantId]     INT            NULL,
    [Email]        NVARCHAR (256) NOT NULL,
    [FullName]     NVARCHAR (150) NOT NULL,
    [Phone]        NVARCHAR (MAX) NULL,
    [PasswordHash] NVARCHAR (MAX) NOT NULL,
    [RoleName]     NVARCHAR (60)  NOT NULL,
    [IsActive]     BIT            NOT NULL,
    [LastLoginAt]  DATETIME2 (7)  NULL,
    [CreatedAt]    DATETIME2 (7)  NOT NULL,
    CONSTRAINT [PK_User] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_User_Email]
    ON [core].[User]([Email] ASC);

