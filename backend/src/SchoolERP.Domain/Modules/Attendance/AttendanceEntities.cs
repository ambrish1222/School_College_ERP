using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Attendance;

public enum AttendanceStatus : byte
{
    Present = 1,
    Absent = 2,
    Late = 3,
    Excused = 4,
    HalfDay = 5
}

public class AttendanceSession : BaseEntity
{
    public int CampusId { get; set; }
    public int AcademicYearId { get; set; }
    public long SectionId { get; set; }
    public long? SubjectId { get; set; }
    public DateOnly Date { get; set; }
    public int? PeriodNo { get; set; }
    public long? MarkedByUserId { get; set; }
    public string? MarkedByName { get; set; }
    public DateTime? MarkedOn { get; set; }
    public bool IsLocked { get; set; }

    public ICollection<StudentAttendance> Entries { get; set; } = new List<StudentAttendance>();
}

public class StudentAttendance : BaseEntity
{
    public long SessionId { get; set; }
    public long StudentId { get; set; }
    public AttendanceStatus Status { get; set; } = AttendanceStatus.Present;
    public string? Remarks { get; set; }

    public AttendanceSession? Session { get; set; }
}

public class Holiday : BaseEntity
{
    public int CampusId { get; set; }
    public DateOnly Date { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class AttendanceAudit : BaseEntity
{
    public long SessionId { get; set; }
    public long StudentId { get; set; }
    public string? OldStatus { get; set; }
    public string NewStatus { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public long? ChangedByUserId { get; set; }
    public string? ChangedByName { get; set; }
    public DateTime ChangedOn { get; set; } = DateTime.UtcNow;
}
