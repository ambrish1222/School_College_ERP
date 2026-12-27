CREATE TABLE [core].[AuditLog] (
    [Id]         BIGINT         IDENTITY (1, 1) NOT NULL,
    [TenantId]   INT            NULL,
    [UserId]     BIGINT         NULL,
    [UserEmail]  NVARCHAR (MAX) NULL,
    [Method]     NVARCHAR (MAX) NOT NULL,
    [Path]       NVARCHAR (MAX) NOT NULL,
    [StatusCode] INT            NOT NULL,
    [Details]    NVARCHAR (MAX) NULL,
    [IpAddress]  NVARCHAR (MAX) NULL,
    [CreatedAt]  DATETIME2 (7)  NOT NULL,
    CONSTRAINT [PK_AuditLog] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE NONCLUSTERED INDEX [IX_AuditLog_TenantId_CreatedAt]
    ON [core].[AuditLog]([TenantId] ASC, [CreatedAt] ASC);

