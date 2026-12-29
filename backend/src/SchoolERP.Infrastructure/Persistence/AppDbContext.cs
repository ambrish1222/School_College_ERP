using Microsoft.EntityFrameworkCore;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Domain.Common;
using SchoolERP.Domain.Modules.Admission;
using SchoolERP.Domain.Modules.Attendance;
using SchoolERP.Domain.Modules.Communication;
using SchoolERP.Domain.Modules.Core;
using SchoolERP.Domain.Modules.Fee;
using SchoolERP.Domain.Modules.Sis;
using SchoolERP.Domain.Modules.Timetable;

namespace SchoolERP.Infrastructure.Persistence;

public class AppDbContext : DbContext, IAppDbContext
{
    private readonly ITenantContext _tenant;

    public AppDbContext(DbContextOptions<AppDbContext> options, ITenantContext tenant)
        : base(options)
    {
        _tenant = tenant;
    }

    private int? CurrentTenantId => _tenant.TenantId;
    private bool BypassTenantFilter => _tenant.IsSuperAdmin && _tenant.TenantId is null;

    // Core
    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<Campus> Campuses => Set<Campus>();
    public DbSet<AcademicYear> AcademicYears => Set<AcademicYear>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<ProgramEntity> Programs => Set<ProgramEntity>();
    public DbSet<Term> Terms => Set<Term>();
    public DbSet<Section> Sections => Set<Section>();
    public DbSet<Subject> Subjects => Set<Subject>();
    public DbSet<NumberSequence> NumberSequences => Set<NumberSequence>();
    public DbSet<Setting> Settings => Set<Setting>();

    // Identity
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Permission> Permissions => Set<Permission>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<UserCampus> UserCampuses => Set<UserCampus>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    // Admission
    public DbSet<LeadSource> LeadSources => Set<LeadSource>();
    public DbSet<Enquiry> Enquiries => Set<Enquiry>();
    public DbSet<FollowUp> FollowUps => Set<FollowUp>();
    public DbSet<Domain.Modules.Admission.Application> Applications => Set<Domain.Modules.Admission.Application>();
    public DbSet<ApplicationDocument> ApplicationDocuments => Set<ApplicationDocument>();
    public DbSet<SeatMatrix> SeatMatrices => Set<SeatMatrix>();
    public DbSet<StatusHistory> StatusHistories => Set<StatusHistory>();

    // SIS
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Guardian> Guardians => Set<Guardian>();
    public DbSet<StudentGuardian> StudentGuardians => Set<StudentGuardian>();
    public DbSet<Enrollment> Enrollments => Set<Enrollment>();
    public DbSet<StudentDocument> StudentDocuments => Set<StudentDocument>();
    public DbSet<StudentStatusHistory> StudentStatusHistories => Set<StudentStatusHistory>();

    // Fee
    public DbSet<FeeHead> FeeHeads => Set<FeeHead>();
    public DbSet<FeeStructure> FeeStructures => Set<FeeStructure>();
    public DbSet<FeeStructureLine> FeeStructureLines => Set<FeeStructureLine>();
    public DbSet<StudentDemand> StudentDemands => Set<StudentDemand>();
    public DbSet<Concession> Concessions => Set<Concession>();
    public DbSet<Receipt> Receipts => Set<Receipt>();
    public DbSet<ReceiptLine> ReceiptLines => Set<ReceiptLine>();

    // Attendance
    public DbSet<AttendanceSession> AttendanceSessions => Set<AttendanceSession>();
    public DbSet<StudentAttendance> StudentAttendances => Set<StudentAttendance>();
    public DbSet<Holiday> Holidays => Set<Holiday>();
    public DbSet<AttendanceAudit> AttendanceAudits => Set<AttendanceAudit>();

    // Timetable
    public DbSet<Period> Periods => Set<Period>();
    public DbSet<TimetableEntry> TimetableEntries => Set<TimetableEntry>();

    // Communication
    public DbSet<Circular> Circulars => Set<Circular>();
    public DbSet<MessageTemplate> MessageTemplates => Set<MessageTemplate>();
    public DbSet<MessageLog> MessageLogs => Set<MessageLog>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);

        // ===== CORE SCHEMA =====
        b.Entity<Tenant>(e =>
        {
            e.ToTable("Tenant", "core");
            e.HasIndex(x => x.Code).IsUnique();
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Code).HasMaxLength(30).IsRequired();
            e.Property(x => x.SubscriptionPlan).HasMaxLength(30).HasDefaultValue("Basic");
        });

        b.Entity<Campus>(e =>
        {
            e.ToTable("Campus", "core");
            e.HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Code).HasMaxLength(30).IsRequired();
            e.HasQueryFilter("Tenant", x => BypassTenantFilter || x.TenantId == CurrentTenantId);
        });

        b.Entity<AcademicYear>(e =>
        {
            e.ToTable("AcademicYear", "core");
            e.HasIndex(x => new { x.TenantId, x.Name }).IsUnique();
            e.Property(x => x.Name).HasMaxLength(20).IsRequired();
            e.HasQueryFilter("Tenant", x => BypassTenantFilter || x.TenantId == CurrentTenantId);
        });

        b.Entity<NumberSequence>(e =>
        {
            e.ToTable("NumberSequence", "core");
            e.HasIndex(x => new { x.TenantId, x.Key }).IsUnique();
            e.Property(x => x.Key).HasMaxLength(50).IsRequired();
            e.Property(x => x.Prefix).HasMaxLength(30).IsRequired();
        });

        b.Entity<Setting>(e =>
        {
            e.ToTable("Setting", "core");
            e.HasIndex(x => new { x.TenantId, x.Key }).IsUnique();
            e.Property(x => x.Key).HasMaxLength(100).IsRequired();
        });

        b.Entity<Department>().ToTable("Department", "core").HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
        b.Entity<ProgramEntity>().ToTable("Program", "core").HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
        b.Entity<Term>().ToTable("Term", "core");
        b.Entity<Section>().ToTable("Section", "core");
        b.Entity<Subject>().ToTable("Subject", "core").HasIndex(x => new { x.TenantId, x.Code }).IsUnique();

        // ===== IDENTITY TABLES (core schema) =====
        b.Entity<User>(e =>
        {
            e.ToTable("User", "core");
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.Email).HasMaxLength(256).IsRequired();
            e.Property(x => x.FullName).HasMaxLength(150).IsRequired();
            e.Property(x => x.RoleName).HasMaxLength(60).IsRequired();
        });

        b.Entity<Role>(e =>
        {
            e.ToTable("Role", "core");
            e.Property(x => x.Name).HasMaxLength(80).IsRequired();
        });

        b.Entity<Permission>(e =>
        {
            e.ToTable("Permission", "core");
            e.HasIndex(x => x.Code).IsUnique();
            e.Property(x => x.Code).HasMaxLength(100).IsRequired();
            e.Property(x => x.Module).HasMaxLength(50).IsRequired();
        });

        b.Entity<RolePermission>(e =>
        {
            e.ToTable("RolePermission", "core");
            e.HasKey(x => new { x.RoleId, x.PermissionId });
        });

        b.Entity<UserRole>(e =>
        {
            e.ToTable("UserRole", "core");
            e.HasKey(x => new { x.UserId, x.RoleId });
        });

        b.Entity<UserCampus>(e =>
        {
            e.ToTable("UserCampus", "core");
            e.HasKey(x => new { x.UserId, x.CampusId });
        });

        b.Entity<RefreshToken>(e =>
        {
            e.ToTable("RefreshToken", "core");
            e.HasIndex(x => x.Token).IsUnique();
            e.Property(x => x.Token).HasMaxLength(256).IsRequired();
        });

        b.Entity<AuditLog>(e =>
        {
            e.ToTable("AuditLog", "core");
            e.HasIndex(x => new { x.TenantId, x.CreatedAt });
        });

        // ===== ADMISSION SCHEMA (adm) =====
        b.Entity<LeadSource>().ToTable("LeadSource", "adm");
        b.Entity<Enquiry>(e =>
        {
            e.ToTable("Enquiry", "adm");
            e.HasIndex(x => new { x.TenantId, x.EnquiryNo }).IsUnique();
            e.Property(x => x.EnquiryNo).HasMaxLength(40).IsRequired();
            e.Property(x => x.StudentName).HasMaxLength(150).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(20).IsRequired();
        });
        b.Entity<FollowUp>().ToTable("FollowUp", "adm");
        b.Entity<Domain.Modules.Admission.Application>(e =>
        {
            e.ToTable("Application", "adm");
            e.HasIndex(x => new { x.TenantId, x.ApplicationNo }).IsUnique();
            e.Property(x => x.ApplicationNo).HasMaxLength(40).IsRequired();
        });
        b.Entity<ApplicationDocument>().ToTable("ApplicationDocument", "adm");
        b.Entity<SeatMatrix>(e =>
        {
            e.ToTable("SeatMatrix", "adm");
            e.HasIndex(x => new { x.TenantId, x.AcademicYearId, x.ProgramId, x.Category }).IsUnique();
            e.Property(x => x.Category).HasMaxLength(40).IsRequired();
            e.Property(x => x.RowVersion).IsRowVersion();
        });
        b.Entity<StatusHistory>(e =>
        {
            e.ToTable("StatusHistory", "adm");
            e.HasIndex(x => new { x.TenantId, x.EntityType, x.EntityId });
        });

        // ===== SIS SCHEMA (sis) =====
        b.Entity<Student>(e =>
        {
            e.ToTable("Student", "sis");
            e.HasIndex(x => new { x.TenantId, x.AdmissionNo }).IsUnique();
            e.HasIndex(x => new { x.TenantId, x.CampusId, x.Status });
            e.Property(x => x.AdmissionNo).HasMaxLength(40).IsRequired();
            e.Property(x => x.FirstName).HasMaxLength(100).IsRequired();
            e.Property(x => x.LastName).HasMaxLength(100);
        });
        b.Entity<Guardian>().ToTable("Guardian", "sis");
        b.Entity<StudentGuardian>().ToTable("StudentGuardian", "sis");
        b.Entity<Enrollment>(e =>
        {
            e.ToTable("Enrollment", "sis");
            e.HasIndex(x => new { x.TenantId, x.StudentId, x.AcademicYearId });
        });
        b.Entity<StudentDocument>(e =>
        {
            e.ToTable("StudentDocument", "sis");
            e.HasIndex(x => new { x.TenantId, x.StudentId });
        });
        b.Entity<StudentStatusHistory>(e =>
        {
            e.ToTable("StudentStatusHistory", "sis");
            e.HasIndex(x => new { x.TenantId, x.StudentId });
        });

        // ===== FEE SCHEMA (fee) =====
        b.Entity<FeeHead>(e =>
        {
            e.ToTable("FeeHead", "fee");
            e.HasIndex(x => new { x.TenantId, x.Code }).IsUnique();
        });
        b.Entity<FeeStructure>().ToTable("FeeStructure", "fee");
        b.Entity<FeeStructureLine>(e =>
        {
            e.ToTable("FeeStructureLine", "fee");
            e.Property(x => x.Amount).HasPrecision(18, 2);
        });
        b.Entity<StudentDemand>(e =>
        {
            e.ToTable("StudentDemand", "fee");
            e.Property(x => x.Amount).HasPrecision(18, 2);
            e.Property(x => x.ConcessionAmount).HasPrecision(18, 2);
            e.Property(x => x.PaidAmount).HasPrecision(18, 2);
            e.Ignore(x => x.BalanceAmount);
            e.HasIndex(x => new { x.TenantId, x.StudentId, x.Status });
        });
        b.Entity<Concession>(e =>
        {
            e.ToTable("Concession", "fee");
            e.Property(x => x.Amount).HasPrecision(18, 2);
        });
        b.Entity<Receipt>(e =>
        {
            e.ToTable("Receipt", "fee");
            e.HasIndex(x => new { x.TenantId, x.ReceiptNo }).IsUnique();
            e.Property(x => x.TotalAmount).HasPrecision(18, 2);
            e.Property(x => x.ReceiptNo).HasMaxLength(40).IsRequired();
        });
        b.Entity<ReceiptLine>(e =>
        {
            e.ToTable("ReceiptLine", "fee");
            e.Property(x => x.Amount).HasPrecision(18, 2);
        });

        // ===== ATTENDANCE SCHEMA (att) =====
        b.Entity<AttendanceSession>(e =>
        {
            e.ToTable("AttendanceSession", "att");
            e.HasIndex(x => new { x.TenantId, x.SectionId, x.Date });
        });
        b.Entity<StudentAttendance>().ToTable("StudentAttendance", "att");
        b.Entity<Holiday>().ToTable("Holiday", "att");
        b.Entity<AttendanceAudit>(e =>
        {
            e.ToTable("AttendanceAudit", "att");
            e.HasIndex(x => new { x.TenantId, x.SessionId, x.StudentId });
        });

        // ===== TIMETABLE SCHEMA (tt) =====
        b.Entity<Period>().ToTable("Period", "tt");
        b.Entity<TimetableEntry>(e =>
        {
            e.ToTable("TimetableEntry", "tt");
            e.HasIndex(x => new { x.TenantId, x.SectionId, x.DayOfWeek, x.PeriodId });
        });

        // ===== COMMUNICATION SCHEMA (comm) =====
        b.Entity<Circular>().ToTable("Circular", "comm");
        b.Entity<MessageTemplate>().ToTable("MessageTemplate", "comm");
        b.Entity<MessageLog>().ToTable("MessageLog", "comm");

        // Apply EF Core 10 named Tenant & SoftDelete query filters + RowVersion to all BaseEntity types
        ApplyFilters<Department>(b);
        ApplyFilters<ProgramEntity>(b);
        ApplyFilters<Term>(b);
        ApplyFilters<Section>(b);
        ApplyFilters<Subject>(b);
        ApplyFilters<LeadSource>(b);
        ApplyFilters<Enquiry>(b);
        ApplyFilters<FollowUp>(b);
        ApplyFilters<Domain.Modules.Admission.Application>(b);
        ApplyFilters<Student>(b);
        ApplyFilters<Guardian>(b);
        ApplyFilters<StudentGuardian>(b);
        ApplyFilters<Enrollment>(b);
        ApplyFilters<FeeHead>(b);
        ApplyFilters<FeeStructure>(b);
        ApplyFilters<FeeStructureLine>(b);
        ApplyFilters<StudentDemand>(b);
        ApplyFilters<Concession>(b);
        ApplyFilters<Receipt>(b);
        ApplyFilters<ReceiptLine>(b);
        ApplyFilters<AttendanceSession>(b);
        ApplyFilters<StudentAttendance>(b);
        ApplyFilters<Holiday>(b);
        ApplyFilters<Period>(b);
        ApplyFilters<TimetableEntry>(b);
        ApplyFilters<Circular>(b);
        ApplyFilters<MessageTemplate>(b);
        ApplyFilters<MessageLog>(b);
    }

    private void ApplyFilters<T>(ModelBuilder b) where T : BaseEntity
    {
        b.Entity<T>()
            .HasQueryFilter("Tenant", e => BypassTenantFilter || e.TenantId == CurrentTenantId)
            .HasQueryFilter("SoftDelete", e => !e.IsDeleted);
        b.Entity<T>().Property(e => e.RowVersion).IsRowVersion();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var currentUserId = _tenant.UserId;
        var currentTenantId = _tenant.TenantId;

        foreach (var entry in ChangeTracker.Entries<BaseEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAt = now;
                entry.Entity.CreatedBy ??= currentUserId;
                if (entry.Entity.TenantId == 0 && currentTenantId.HasValue)
                {
                    entry.Entity.TenantId = currentTenantId.Value;
                }
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.ModifiedAt = now;
                entry.Entity.ModifiedBy = currentUserId;
            }
        }

        return base.SaveChangesAsync(cancellationToken);
    }
}
