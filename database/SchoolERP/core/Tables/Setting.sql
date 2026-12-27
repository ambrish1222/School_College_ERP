CREATE TABLE [core].[Setting] (
    [Id]         INT            IDENTITY (1, 1) NOT NULL,
    [TenantId]   INT            NOT NULL,
    [Key]        NVARCHAR (100) NOT NULL,
    [Value]      NVARCHAR (MAX) NOT NULL,
    [ModifiedAt] DATETIME2 (7)  NOT NULL,
    CONSTRAINT [PK_Setting] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_Setting_TenantId_Key]
    ON [core].[Setting]([TenantId] ASC, [Key] ASC);

