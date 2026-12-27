using System.ComponentModel.DataAnnotations;
using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Admission;

public enum EnquiryStatus : byte
{
    New = 1,
    Contacted = 2,
    Interested = 3,
    VisitScheduled = 4,
    Converted = 5,
    Lost = 6
}

public enum ApplicationStatus : byte
{
    Draft = 1,
    Submitted = 2,
    Verification = 3,
    Interview = 4,
    Approved = 5,
    Waitlisted = 6,
    Rejected = 7,
    FeePending = 8,
    Admitted = 9
}

public enum DocumentStatus : byte
{
    Pending = 1,
    Uploaded = 2,
    Verified = 3,
    Rejected = 4
}

public class LeadSource : BaseEntity
{
    public string Name { get; set; } = string.Empty;
}

public class Enquiry : BaseEntity
{
    public int CampusId { get; set; }
    public int AcademicYearId { get; set; }
    public string EnquiryNo { get; set; } = string.Empty;
    public string StudentName { get; set; } = string.Empty;
    public string GuardianName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public long? ProgramId { get; set; }
    public long? LeadSourceId { get; set; }
    public long? AssignedToUserId { get; set; }
    public EnquiryStatus Status { get; set; } = EnquiryStatus.New;
    public string? Notes { get; set; }
    public DateTime? NextFollowUpDate { get; set; }
    public string? LostReason { get; set; }
}

public class FollowUp : BaseEntity
{
    public long EnquiryId { get; set; }
    public DateTime FollowUpDate { get; set; }
    public string Mode { get; set; } = "Call"; // Call, Walk-in, Email, WhatsApp
    public string Notes { get; set; } = string.Empty;
    public string? Outcome { get; set; } // Connected, NoResponse, Interested, VisitScheduled, NotInterested
    public DateTime? NextFollowUpDate { get; set; }
}

public class Application : BaseEntity
{
    public int CampusId { get; set; }
    public int AcademicYearId { get; set; }
    public long? EnquiryId { get; set; }
    public string ApplicationNo { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string? LastName { get; set; }
    public DateOnly DateOfBirth { get; set; }
    public byte? Gender { get; set; } // 1 Male, 2 Female, 3 Other
    public string GuardianName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public long ProgramId { get; set; }
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Draft;
    public long? AdmittedStudentId { get; set; }
    public string? Remarks { get; set; }
}

public class ApplicationDocument : BaseEntity
{
    public long ApplicationId { get; set; }
    public string DocumentName { get; set; } = string.Empty; // Birth Certificate, Transfer Certificate, Marksheet, etc.
    public string? FilePath { get; set; }
    public DocumentStatus Status { get; set; } = DocumentStatus.Pending;
    public string? Remarks { get; set; }
}

public class SeatMatrix : BaseEntity
{
    public int AcademicYearId { get; set; }
    public long ProgramId { get; set; }
    public string Category { get; set; } = "General";
    public int TotalSeats { get; set; }
    public int FilledSeats { get; set; }
    [Timestamp]
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();
}

public class StatusHistory : BaseEntity
{
    public string EntityType { get; set; } = string.Empty; // Enquiry | Application
    public long EntityId { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public long? ChangedByUserId { get; set; }
    public string? ChangedByName { get; set; }
    public DateTime ChangedOn { get; set; } = DateTime.UtcNow;
    public string? Notes { get; set; }
}
