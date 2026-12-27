using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Timetable;

public class Period : BaseEntity
{
    public int CampusId { get; set; }
    public int PeriodNo { get; set; }
    public string Name { get; set; } = string.Empty; // Period 1, Break, etc.
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public bool IsBreak { get; set; }
}

public class TimetableEntry : BaseEntity
{
    public int CampusId { get; set; }
    public int AcademicYearId { get; set; }
    public long SectionId { get; set; }
    public long SubjectId { get; set; }
    public long? FacultyUserId { get; set; }
    public byte DayOfWeek { get; set; } // 1 Mon ... 6 Sat
    public long PeriodId { get; set; }
    public string? RoomNo { get; set; }
}
