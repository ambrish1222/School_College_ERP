CREATE TABLE [core].[RefreshToken] (
    [Id]              BIGINT         IDENTITY (1, 1) NOT NULL,
    [UserId]          BIGINT         NOT NULL,
    [Token]           NVARCHAR (256) NOT NULL,
    [ExpiresAt]       DATETIME2 (7)  NOT NULL,
    [CreatedAt]       DATETIME2 (7)  NOT NULL,
    [RevokedAt]       DATETIME2 (7)  NULL,
    [ReplacedByToken] NVARCHAR (MAX) NULL,
    CONSTRAINT [PK_RefreshToken] PRIMARY KEY CLUSTERED ([Id] ASC),
    CONSTRAINT [FK_RefreshToken_User_UserId] FOREIGN KEY ([UserId]) REFERENCES [core].[User] ([Id]) ON DELETE CASCADE
);


GO
CREATE NONCLUSTERED INDEX [IX_RefreshToken_UserId]
    ON [core].[RefreshToken]([UserId] ASC);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_RefreshToken_Token]
    ON [core].[RefreshToken]([Token] ASC);

