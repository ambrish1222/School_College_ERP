CREATE TABLE [adm].[SeatMatrix] (
    [Id]             BIGINT        IDENTITY (1, 1) NOT NULL,
    [AcademicYearId] INT           NOT NULL,
    [ProgramId]      BIGINT        NOT NULL,
    [Category]       NVARCHAR (40) NOT NULL,
    [TotalSeats]     INT           NOT NULL,
    [FilledSeats]    INT           NOT NULL,
    [RowVersion]     ROWVERSION    NOT NULL,
    [TenantId]       INT           NOT NULL,
    [CreatedAt]      DATETIME2 (7) NOT NULL,
    [CreatedBy]      BIGINT        NULL,
    [ModifiedAt]     DATETIME2 (7) NULL,
    [ModifiedBy]     BIGINT        NULL,
    [IsDeleted]      BIT           NOT NULL,
    PRIMARY KEY CLUSTERED ([Id] ASC)
);

