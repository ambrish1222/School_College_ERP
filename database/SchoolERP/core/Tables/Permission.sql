CREATE TABLE [core].[Permission] (
    [Id]          BIGINT         IDENTITY (1, 1) NOT NULL,
    [Code]        NVARCHAR (100) NOT NULL,
    [Module]      NVARCHAR (50)  NOT NULL,
    [Description] NVARCHAR (MAX) NOT NULL,
    CONSTRAINT [PK_Permission] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Permission_Code]
    ON [core].[Permission]([Code] ASC);

