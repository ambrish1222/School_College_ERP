using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Admission;
using SchoolERP.Domain.Modules.Core;
using SchoolERP.Domain.Modules.Fee;
using SchoolERP.Domain.Modules.Sis;

namespace SchoolERP.Infrastructure.Persistence;

public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<AppDbContext>>();

        await db.Database.EnsureCreatedAsync();
        await EnsureAdmissionSchemaAsync(db);
        await EnsureSisSchemaAsync(db);
        await EnsureAttendanceSchemaAsync(db);

        // 1. Seed Permissions
        var existingCodes = await db.Permissions.Select(p => p.Code).ToListAsync();
        foreach (var (code, module, desc) in Permissions.All)
        {
            if (!existingCodes.Contains(code))
            {
                db.Permissions.Add(new Permission { Code = code, Module = module, Description = desc });
            }
        }
        await db.SaveChangesAsync();

        var allPermissions = await db.Permissions.ToListAsync();

        // 2. Seed System Roles (matching Section 2 of SchoolERP_Project_Structure.md)
        var roleDefs = new (string Name, string Desc, Func<Permission, bool> Grant)[]
        {
            ("SuperAdmin", "Platform administrator with cross-tenant control", _ => true),
            ("InstitutionAdmin", "Full access inside assigned institution", p => p.Code != Permissions.SuperAdminTenantsManage),
            ("Principal", "Management overview, approvals and reports", p => p.Code != Permissions.SuperAdminTenantsManage && p.Code != Permissions.RolesManage),
            ("AdmissionCounsellor", "Manage enquiries, follow-ups and applications", p => p.Module is "Admission" or "Dashboard" || p.Code is Permissions.StudentsView or Permissions.MastersView),
            ("Accountant", "Fee setup, collection, day book and reports", p => p.Module is "Fees" or "Reports" or "Dashboard" || p.Code is Permissions.StudentsView or Permissions.MastersView),
            ("Faculty", "Attendance, timetable and circulars", p => p.Module is "Attendance" or "Timetable" or "Dashboard" || p.Code is Permissions.StudentsView or Permissions.CommunicationView or Permissions.MastersView),
            ("OfficeStaff", "Students, admissions and communication", p => p.Module is "Students" or "Admission" or "Communication" or "Dashboard" || p.Code is Permissions.MastersView or Permissions.FeesView),
            ("Student", "Student portal read access", p => p.Code is Permissions.DashboardView or Permissions.TimetableView or Permissions.AttendanceView or Permissions.CommunicationView),
            ("Parent", "Parent portal read access for own children", p => p.Code is Permissions.DashboardView or Permissions.TimetableView or Permissions.AttendanceView or Permissions.FeesView or Permissions.CommunicationView),
        };

        foreach (var (name, desc, grant) in roleDefs)
        {
            var role = await db.Roles.Include(r => r.RolePermissions).FirstOrDefaultAsync(r => r.Name == name && r.TenantId == null);
            if (role == null)
            {
                role = new Role { Name = name, Description = desc, IsSystemRole = true };
                db.Roles.Add(role);
                await db.SaveChangesAsync();
            }

            var currentPermIds = role.RolePermissions.Select(rp => rp.PermissionId).ToHashSet();
            foreach (var perm in allPermissions.Where(grant))
            {
                if (!currentPermIds.Contains(perm.Id))
                {
                    db.RolePermissions.Add(new RolePermission { RoleId = role.Id, PermissionId = perm.Id });
                }
            }
        }
        await db.SaveChangesAsync();

        // 3. Seed SuperAdmin user
        var superAdminRole = await db.Roles.FirstAsync(r => r.Name == "SuperAdmin" && r.TenantId == null);
        if (!await db.Users.AnyAsync(u => u.Email == "superadmin@schoolerp.local"))
        {
            var sa = new User
            {
                Email = "superadmin@schoolerp.local",
                FullName = "Platform Super Admin",
                RoleName = "SuperAdmin",
                PasswordHash = hasher.Hash("Admin@123"),
                IsActive = true
            };
            db.Users.Add(sa);
            await db.SaveChangesAsync();
            db.UserRoles.Add(new UserRole { UserId = sa.Id, RoleId = superAdminRole.Id });
            await db.SaveChangesAsync();
        }

        // 4. Seed Demo School Tenant + Institution Admin + Sample Data
        var demoTenant = await db.Tenants.FirstOrDefaultAsync(t => t.Code == "GREENFIELD");
        if (demoTenant == null)
        {
            demoTenant = new Tenant
            {
                Name = "Greenfield Public School",
                Code = "GREENFIELD",
                InstitutionType = InstitutionType.School,
                Email = "info@greenfieldschool.edu",
                Phone = "+91 9876543210",
                City = "Bengaluru",
                State = "Karnataka",
                SubscriptionPlan = "Professional",
                SubscriptionStartDate = DateTime.UtcNow.AddDays(-10),
                SubscriptionEndDate = DateTime.UtcNow.AddYears(1),
                IsActive = true
            };
            db.Tenants.Add(demoTenant);
            await db.SaveChangesAsync();

            var campus = new Campus
            {
                TenantId = demoTenant.Id,
                Name = "Main Campus",
                Code = "MAIN",
                Address = "12 Knowledge Park Road",
                Phone = "+91 9876543210"
            };
            db.Campuses.Add(campus);

            var ay = new AcademicYear
            {
                TenantId = demoTenant.Id,
                Name = "2026-27",
                StartDate = new DateOnly(2026, 4, 1),
                EndDate = new DateOnly(2027, 3, 31),
                IsCurrent = true
            };
            db.AcademicYears.Add(ay);

            db.NumberSequences.AddRange(
                new NumberSequence { TenantId = demoTenant.Id, Key = "ENQUIRY", Prefix = "ENQ-26-", NextNumber = 1, Padding = 4 },
                new NumberSequence { TenantId = demoTenant.Id, Key = "APPLICATION", Prefix = "APP-26-", NextNumber = 1, Padding = 4 },
                new NumberSequence { TenantId = demoTenant.Id, Key = "ADMISSION", Prefix = "ADM-26-", NextNumber = 2, Padding = 4 },
                new NumberSequence { TenantId = demoTenant.Id, Key = "RECEIPT", Prefix = "RCP-26-", NextNumber = 1, Padding = 4 }
            );
            await db.SaveChangesAsync();

            // Seed Institution Admin user
            var instAdminRole = await db.Roles.FirstAsync(r => r.Name == "InstitutionAdmin" && r.TenantId == null);
            var instAdmin = new User
            {
                TenantId = demoTenant.Id,
                Email = "admin@greenfieldschool.edu",
                FullName = "Anita Sharma (Admin)",
                RoleName = "InstitutionAdmin",
                PasswordHash = hasher.Hash("Admin@123"),
                IsActive = true
            };
            db.Users.Add(instAdmin);
            await db.SaveChangesAsync();
            db.UserRoles.Add(new UserRole { UserId = instAdmin.Id, RoleId = instAdminRole.Id });
            db.UserCampuses.Add(new UserCampus { UserId = instAdmin.Id, CampusId = campus.Id });

            // Seed Programs, Sections, Subjects
            var prog = new ProgramEntity { TenantId = demoTenant.Id, CampusId = campus.Id, Name = "Class 10", Code = "CLS-10", SortOrder = 10 };
            var prog9 = new ProgramEntity { TenantId = demoTenant.Id, CampusId = campus.Id, Name = "Class 9", Code = "CLS-09", SortOrder = 9 };
            db.Programs.AddRange(prog, prog9);
            await db.SaveChangesAsync();

            var secA = new Section { TenantId = demoTenant.Id, CampusId = campus.Id, ProgramId = prog.Id, Name = "A", Capacity = 40, RoomNo = "101" };
            var secB = new Section { TenantId = demoTenant.Id, CampusId = campus.Id, ProgramId = prog.Id, Name = "B", Capacity = 40, RoomNo = "102" };
            db.Sections.AddRange(secA, secB);

            db.Subjects.AddRange(
                new Subject { TenantId = demoTenant.Id, ProgramId = prog.Id, Name = "Mathematics", Code = "MATH-10" },
                new Subject { TenantId = demoTenant.Id, ProgramId = prog.Id, Name = "Science", Code = "SCI-10" },
                new Subject { TenantId = demoTenant.Id, ProgramId = prog.Id, Name = "English", Code = "ENG-10" }
            );

            // Seed Fee Heads
            var tuition = new FeeHead { TenantId = demoTenant.Id, Name = "Tuition Fee", Code = "TUITION", IsRecurring = true };
            var transport = new FeeHead { TenantId = demoTenant.Id, Name = "Transport Fee", Code = "TRANS", IsRecurring = true };
            db.FeeHeads.AddRange(tuition, transport);

            // Seed Lead Sources
            db.LeadSources.AddRange(
                new LeadSource { TenantId = demoTenant.Id, Name = "Walk-in" },
                new LeadSource { TenantId = demoTenant.Id, Name = "Phone" },
                new LeadSource { TenantId = demoTenant.Id, Name = "Website" },
                new LeadSource { TenantId = demoTenant.Id, Name = "Referral" },
                new LeadSource { TenantId = demoTenant.Id, Name = "Campaign" }
            );
            await db.SaveChangesAsync();

            // Seed one sample Student + Enrollment + Fee Demand
            var student = new Student
            {
                TenantId = demoTenant.Id,
                CampusId = campus.Id,
                AdmissionNo = "ADM-26-0001",
                FirstName = "Aarav",
                LastName = "Patel",
                DateOfBirth = new DateOnly(2011, 5, 14),
                Gender = 1,
                Mobile = "9876500001",
                Email = "aarav.patel@example.com",
                Status = StudentStatus.Active
            };
            db.Students.Add(student);
            await db.SaveChangesAsync();

            db.Enrollments.Add(new Enrollment
            {
                TenantId = demoTenant.Id,
                StudentId = student.Id,
                CampusId = campus.Id,
                AcademicYearId = ay.Id,
                ProgramId = prog.Id,
                SectionId = secA.Id,
                RollNo = "01",
                IsCurrent = true
            });

            db.StudentDemands.Add(new StudentDemand
            {
                TenantId = demoTenant.Id,
                StudentId = student.Id,
                AcademicYearId = ay.Id,
                FeeHeadId = tuition.Id,
                TermLabel = "Term 1",
                Amount = 15000m,
                DueDate = new DateOnly(2026, 7, 15),
                Status = DemandStatus.Pending
            });

            await db.SaveChangesAsync();
            logger.LogInformation("Seeded demo tenant GREENFIELD with admin@greenfieldschool.edu / Admin@123");
        }
    }

    private static async Task EnsureAdmissionSchemaAsync(AppDbContext db)
    {
        const string sql = """
            IF COL_LENGTH('adm.Enquiry', 'LostReason') IS NULL
                ALTER TABLE [adm].[Enquiry] ADD [LostReason] nvarchar(max) NULL;

            IF COL_LENGTH('adm.FollowUp', 'Outcome') IS NULL
                ALTER TABLE [adm].[FollowUp] ADD [Outcome] nvarchar(max) NULL;

            IF OBJECT_ID('adm.ApplicationDocument', 'U') IS NULL
            CREATE TABLE [adm].[ApplicationDocument] (
                [Id] bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [ApplicationId] bigint NOT NULL,
                [DocumentName] nvarchar(max) NOT NULL,
                [FilePath] nvarchar(max) NULL,
                [Status] tinyint NOT NULL,
                [Remarks] nvarchar(max) NULL,
                [TenantId] int NOT NULL,
                [CreatedAt] datetime2 NOT NULL,
                [CreatedBy] bigint NULL,
                [ModifiedAt] datetime2 NULL,
                [ModifiedBy] bigint NULL,
                [IsDeleted] bit NOT NULL,
                [RowVersion] varbinary(max) NOT NULL DEFAULT 0x
            );

            IF OBJECT_ID('adm.SeatMatrix', 'U') IS NULL
            CREATE TABLE [adm].[SeatMatrix] (
                [Id] bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [AcademicYearId] int NOT NULL,
                [ProgramId] bigint NOT NULL,
                [Category] nvarchar(40) NOT NULL,
                [TotalSeats] int NOT NULL,
                [FilledSeats] int NOT NULL,
                [RowVersion] rowversion NOT NULL,
                [TenantId] int NOT NULL,
                [CreatedAt] datetime2 NOT NULL,
                [CreatedBy] bigint NULL,
                [ModifiedAt] datetime2 NULL,
                [ModifiedBy] bigint NULL,
                [IsDeleted] bit NOT NULL
            );

            IF OBJECT_ID('adm.StatusHistory', 'U') IS NULL
            CREATE TABLE [adm].[StatusHistory] (
                [Id] bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [EntityType] nvarchar(max) NOT NULL,
                [EntityId] bigint NOT NULL,
                [FromStatus] nvarchar(max) NULL,
                [ToStatus] nvarchar(max) NOT NULL,
                [ChangedByUserId] bigint NULL,
                [ChangedByName] nvarchar(max) NULL,
                [ChangedOn] datetime2 NOT NULL,
                [Notes] nvarchar(max) NULL,
                [TenantId] int NOT NULL,
                [CreatedAt] datetime2 NOT NULL,
                [CreatedBy] bigint NULL,
                [ModifiedAt] datetime2 NULL,
                [ModifiedBy] bigint NULL,
                [IsDeleted] bit NOT NULL,
                [RowVersion] varbinary(max) NOT NULL DEFAULT 0x
            );
            """;

        await db.Database.ExecuteSqlRawAsync(sql);
    }

    private static async Task EnsureSisSchemaAsync(AppDbContext db)
    {
        const string sql = """
            IF COL_LENGTH('sis.Student', 'Category') IS NULL
                ALTER TABLE [sis].[Student] ADD [Category] nvarchar(40) NULL;
            IF COL_LENGTH('sis.Student', 'PhotoUrl') IS NULL
                ALTER TABLE [sis].[Student] ADD [PhotoUrl] nvarchar(max) NULL;
            IF COL_LENGTH('sis.Student', 'ApplicationId') IS NULL
                ALTER TABLE [sis].[Student] ADD [ApplicationId] bigint NULL;
            IF COL_LENGTH('sis.Student', 'ApaarId') IS NULL
                ALTER TABLE [sis].[Student] ADD [ApaarId] nvarchar(40) NULL;
            IF COL_LENGTH('sis.Student', 'UdisePen') IS NULL
                ALTER TABLE [sis].[Student] ADD [UdisePen] nvarchar(40) NULL;
            IF COL_LENGTH('sis.Student', 'DirectAdmissionReason') IS NULL
                ALTER TABLE [sis].[Student] ADD [DirectAdmissionReason] nvarchar(max) NULL;

            IF OBJECT_ID('sis.StudentDocument', 'U') IS NULL
            CREATE TABLE [sis].[StudentDocument] (
                [Id] bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [StudentId] bigint NOT NULL,
                [DocumentType] nvarchar(120) NOT NULL,
                [FilePath] nvarchar(max) NULL,
                [VerificationStatus] tinyint NOT NULL,
                [Remarks] nvarchar(max) NULL,
                [TenantId] int NOT NULL,
                [CreatedAt] datetime2 NOT NULL,
                [CreatedBy] bigint NULL,
                [ModifiedAt] datetime2 NULL,
                [ModifiedBy] bigint NULL,
                [IsDeleted] bit NOT NULL,
                [RowVersion] varbinary(max) NOT NULL DEFAULT 0x
            );

            IF OBJECT_ID('sis.StudentStatusHistory', 'U') IS NULL
            CREATE TABLE [sis].[StudentStatusHistory] (
                [Id] bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [StudentId] bigint NOT NULL,
                [FromStatus] nvarchar(40) NULL,
                [ToStatus] nvarchar(40) NOT NULL,
                [Reason] nvarchar(max) NULL,
                [ChangedByUserId] bigint NULL,
                [ChangedByName] nvarchar(max) NULL,
                [ChangedOn] datetime2 NOT NULL,
                [TenantId] int NOT NULL,
                [CreatedAt] datetime2 NOT NULL,
                [CreatedBy] bigint NULL,
                [ModifiedAt] datetime2 NULL,
                [ModifiedBy] bigint NULL,
                [IsDeleted] bit NOT NULL,
                [RowVersion] varbinary(max) NOT NULL DEFAULT 0x
            );
            """;

        await db.Database.ExecuteSqlRawAsync(sql);
    }

    private static async Task EnsureAttendanceSchemaAsync(AppDbContext db)
    {
        const string sql = """
            IF COL_LENGTH('att.AttendanceSession', 'MarkedByName') IS NULL
                ALTER TABLE [att].[AttendanceSession] ADD [MarkedByName] nvarchar(150) NULL;
            IF COL_LENGTH('att.AttendanceSession', 'MarkedOn') IS NULL
                ALTER TABLE [att].[AttendanceSession] ADD [MarkedOn] datetime2 NULL;
            IF COL_LENGTH('att.AttendanceSession', 'IsLocked') IS NULL
                ALTER TABLE [att].[AttendanceSession] ADD [IsLocked] bit NOT NULL DEFAULT 0;

            IF OBJECT_ID('att.AttendanceAudit', 'U') IS NULL
            CREATE TABLE [att].[AttendanceAudit] (
                [Id] bigint IDENTITY(1,1) NOT NULL PRIMARY KEY,
                [SessionId] bigint NOT NULL,
                [StudentId] bigint NOT NULL,
                [OldStatus] nvarchar(40) NULL,
                [NewStatus] nvarchar(40) NOT NULL,
                [Reason] nvarchar(max) NULL,
                [ChangedByUserId] bigint NULL,
                [ChangedByName] nvarchar(max) NULL,
                [ChangedOn] datetime2 NOT NULL,
                [TenantId] int NOT NULL,
                [CreatedAt] datetime2 NOT NULL,
                [CreatedBy] bigint NULL,
                [ModifiedAt] datetime2 NULL,
                [ModifiedBy] bigint NULL,
                [IsDeleted] bit NOT NULL,
                [RowVersion] varbinary(max) NOT NULL DEFAULT 0x
            );
            """;

        await db.Database.ExecuteSqlRawAsync(sql);
    }
}
