using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Admission;

public enum EnquiryStatus : byte
{
    New = 1,
    Contacted = 2,
    FollowUp = 3,
    Applied = 4,
    Admitted = 5,
    Lost = 6
}

public enum ApplicationStatus : byte
{
    Draft = 1,
    Submitted = 2,
    Verified = 3,
    Approved = 4,
    Admitted = 5,
    Rejected = 6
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
}

public class FollowUp : BaseEntity
{
    public long EnquiryId { get; set; }
    public DateTime FollowUpDate { get; set; }
    public string Mode { get; set; } = "Phone"; // Phone, Walk-in, Email, WhatsApp
    public string Notes { get; set; } = string.Empty;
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
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Submitted;
    public long? AdmittedStudentId { get; set; }
    public string? Remarks { get; set; }
}
