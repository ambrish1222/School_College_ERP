using Microsoft.EntityFrameworkCore;
using SchoolERP.Domain.Modules.Admission;
using SchoolERP.Domain.Modules.Attendance;
using SchoolERP.Domain.Modules.Communication;
using SchoolERP.Domain.Modules.Core;
using SchoolERP.Domain.Modules.Fee;
using SchoolERP.Domain.Modules.Sis;
using SchoolERP.Domain.Modules.Timetable;

namespace SchoolERP.Application.Common.Interfaces;

public interface ITenantContext
{
    int? TenantId { get; }
    int? CampusId { get; }
    long? UserId { get; }
    string? UserEmail { get; }
    string? RoleName { get; }
    bool IsSuperAdmin { get; }
    void SetTenantOverride(int? tenantId);
}

public interface IPasswordHasher
{
    string Hash(string password);
    bool Verify(string password, string hash);
}

public interface IJwtTokenGenerator
{
    (string Token, DateTime ExpiresAt) GenerateAccessToken(User user, IEnumerable<string> permissions);
    string GenerateRefreshToken();
}

public interface IAppDbContext
{
    // Core
    DbSet<Tenant> Tenants { get; }
    DbSet<Campus> Campuses { get; }
    DbSet<AcademicYear> AcademicYears { get; }
    DbSet<Department> Departments { get; }
    DbSet<ProgramEntity> Programs { get; }
    DbSet<Term> Terms { get; }
    DbSet<Section> Sections { get; }
    DbSet<Subject> Subjects { get; }
    DbSet<NumberSequence> NumberSequences { get; }
    DbSet<Setting> Settings { get; }

    // Identity
    DbSet<User> Users { get; }
    DbSet<Role> Roles { get; }
    DbSet<Permission> Permissions { get; }
    DbSet<RolePermission> RolePermissions { get; }
    DbSet<UserRole> UserRoles { get; }
    DbSet<UserCampus> UserCampuses { get; }
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<AuditLog> AuditLogs { get; }

    // Admission
    DbSet<LeadSource> LeadSources { get; }
    DbSet<Enquiry> Enquiries { get; }
    DbSet<FollowUp> FollowUps { get; }
    DbSet<Domain.Modules.Admission.Application> Applications { get; }
    DbSet<ApplicationDocument> ApplicationDocuments { get; }
    DbSet<SeatMatrix> SeatMatrices { get; }
    DbSet<StatusHistory> StatusHistories { get; }

    // SIS
    DbSet<Student> Students { get; }
    DbSet<Guardian> Guardians { get; }
    DbSet<StudentGuardian> StudentGuardians { get; }
    DbSet<Enrollment> Enrollments { get; }
    DbSet<StudentDocument> StudentDocuments { get; }
    DbSet<StudentStatusHistory> StudentStatusHistories { get; }

    // Fee
    DbSet<FeeHead> FeeHeads { get; }
    DbSet<FeeStructure> FeeStructures { get; }
    DbSet<FeeStructureLine> FeeStructureLines { get; }
    DbSet<StudentDemand> StudentDemands { get; }
    DbSet<Concession> Concessions { get; }
    DbSet<Receipt> Receipts { get; }
    DbSet<ReceiptLine> ReceiptLines { get; }

    // Attendance
    DbSet<AttendanceSession> AttendanceSessions { get; }
    DbSet<StudentAttendance> StudentAttendances { get; }
    DbSet<Holiday> Holidays { get; }
    DbSet<AttendanceAudit> AttendanceAudits { get; }

    // Timetable
    DbSet<Period> Periods { get; }
    DbSet<TimetableEntry> TimetableEntries { get; }

    // Communication
    DbSet<Circular> Circulars { get; }
    DbSet<MessageTemplate> MessageTemplates { get; }
    DbSet<MessageLog> MessageLogs { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
