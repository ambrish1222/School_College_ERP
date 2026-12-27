CREATE TABLE [core].[NumberSequence] (
    [Id]         INT           IDENTITY (1, 1) NOT NULL,
    [TenantId]   INT           NOT NULL,
    [Key]        NVARCHAR (50) NOT NULL,
    [Prefix]     NVARCHAR (30) NOT NULL,
    [NextNumber] INT           NOT NULL,
    [Padding]    INT           NOT NULL,
    CONSTRAINT [PK_NumberSequence] PRIMARY KEY CLUSTERED ([Id] ASC)
);


GO
CREATE UNIQUE NONCLUSTERED INDEX [IX_NumberSequence_TenantId_Key]
    ON [core].[NumberSequence]([TenantId] ASC, [Key] ASC);

