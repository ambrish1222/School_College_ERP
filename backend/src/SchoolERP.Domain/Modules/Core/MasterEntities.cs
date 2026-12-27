using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Core;

public enum InstitutionType : byte
{
    School = 1,
    College = 2,
    University = 3
}

public class Tenant
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public InstitutionType InstitutionType { get; set; } = InstitutionType.School;
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? State { get; set; }
    public string? LogoUrl { get; set; }
    public string SubscriptionPlan { get; set; } = "Basic"; // Basic, Professional, Enterprise
    public DateTime? SubscriptionStartDate { get; set; }
    public DateTime? SubscriptionEndDate { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ModifiedAt { get; set; }
}

public class Campus
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? Phone { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Tenant? Tenant { get; set; }
}

public class AcademicYear
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string Name { get; set; } = string.Empty; // e.g., 2026-27
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsCurrent { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Department : BaseEntity
{
    public int CampusId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public class ProgramEntity : BaseEntity
{
    public int CampusId { get; set; }
    public long? DepartmentId { get; set; }
    public string Name { get; set; } = string.Empty; // e.g. Class 1, B.Tech CSE
    public string Code { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Term : BaseEntity
{
    public long ProgramId { get; set; }
    public string Name { get; set; } = string.Empty; // e.g. Term 1, Semester 1
    public int SortOrder { get; set; }
}

public class Section : BaseEntity
{
    public int CampusId { get; set; }
    public long ProgramId { get; set; }
    public string Name { get; set; } = string.Empty; // e.g. A, B, C
    public int Capacity { get; set; } = 40;
    public string? RoomNo { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Subject : BaseEntity
{
    public long? ProgramId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public bool IsElective { get; set; }
    public bool IsActive { get; set; } = true;
}

public class NumberSequence
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string Key { get; set; } = string.Empty; // e.g., ADMISSION, RECEIPT, ENQUIRY
    public string Prefix { get; set; } = string.Empty;
    public int NextNumber { get; set; } = 1;
    public int Padding { get; set; } = 4;
}

public class Setting
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public DateTime ModifiedAt { get; set; } = DateTime.UtcNow;
}
