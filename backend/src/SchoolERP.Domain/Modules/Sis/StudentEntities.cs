using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Sis;

public enum StudentStatus : byte
{
    Active = 1,
    Promoted = 2,
    Alumni = 3,
    Transferred = 4,
    Withdrawn = 5,
    Suspended = 6,
    PassedOut = 7
}

public class Student : BaseEntity
{
    public int CampusId { get; set; }
    public string AdmissionNo { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string? LastName { get; set; }
    public DateOnly DateOfBirth { get; set; }
    public byte? Gender { get; set; }
    public string? Category { get; set; }
    public string? PhotoUrl { get; set; }
    public long? ApplicationId { get; set; }
    public string? ApaarId { get; set; }
    public string? UdisePen { get; set; }
    public string? DirectAdmissionReason { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? BloodGroup { get; set; }
    public DateOnly AdmissionDate { get; set; } = DateOnly.FromDateTime(DateTime.UtcNow);
    public StudentStatus Status { get; set; } = StudentStatus.Active;

    public ICollection<Enrollment> Enrollments { get; set; } = new List<Enrollment>();
    public ICollection<StudentGuardian> StudentGuardians { get; set; } = new List<StudentGuardian>();
    public ICollection<StudentDocument> Documents { get; set; } = new List<StudentDocument>();
    public ICollection<StudentStatusHistory> StatusHistories { get; set; } = new List<StudentStatusHistory>();
}

public class Guardian : BaseEntity
{
    public string FullName { get; set; } = string.Empty;
    public string Relation { get; set; } = "Father";
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Occupation { get; set; }
    public long? UserId { get; set; }
}

public class StudentGuardian : BaseEntity
{
    public long StudentId { get; set; }
    public long GuardianId { get; set; }
    public bool IsPrimary { get; set; }

    public Student? Student { get; set; }
    public Guardian? Guardian { get; set; }
}

public class Enrollment : BaseEntity
{
    public long StudentId { get; set; }
    public int CampusId { get; set; }
    public int AcademicYearId { get; set; }
    public long ProgramId { get; set; }
    public long? TermId { get; set; }
    public long? SectionId { get; set; }
    public string? RollNo { get; set; }
    public bool IsCurrent { get; set; } = true;

    public Student? Student { get; set; }
}

public class StudentDocument : BaseEntity
{
    public long StudentId { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string? FilePath { get; set; }
    public byte VerificationStatus { get; set; } = 1; // 1=Pending, 2=Uploaded, 3=Verified, 4=Rejected
    public string? Remarks { get; set; }

    public Student? Student { get; set; }
}

public class StudentStatusHistory : BaseEntity
{
    public long StudentId { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public long? ChangedByUserId { get; set; }
    public string? ChangedByName { get; set; }
    public DateTime ChangedOn { get; set; } = DateTime.UtcNow;

    public Student? Student { get; set; }
}
