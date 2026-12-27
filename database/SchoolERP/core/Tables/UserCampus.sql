CREATE TABLE [core].[UserCampus] (
    [UserId]   BIGINT NOT NULL,
    [CampusId] INT    NOT NULL,
    CONSTRAINT [PK_UserCampus] PRIMARY KEY CLUSTERED ([UserId] ASC, [CampusId] ASC),
    CONSTRAINT [FK_UserCampus_Campus_CampusId] FOREIGN KEY ([CampusId]) REFERENCES [core].[Campus] ([Id]) ON DELETE CASCADE,
    CONSTRAINT [FK_UserCampus_User_UserId] FOREIGN KEY ([UserId]) REFERENCES [core].[User] ([Id]) ON DELETE CASCADE
);


GO
CREATE NONCLUSTERED INDEX [IX_UserCampus_CampusId]
    ON [core].[UserCampus]([CampusId] ASC);

