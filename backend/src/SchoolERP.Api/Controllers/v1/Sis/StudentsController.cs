using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Models;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Core;
using SchoolERP.Domain.Modules.Fee;
using SchoolERP.Domain.Modules.Sis;

namespace SchoolERP.Api.Controllers.v1.Sis;

public record CreateStudentRequest(
    int CampusId,
    int AcademicYearId,
    long ProgramId,
    long? SectionId,
    string? RollNo,
    string FirstName,
    string? LastName,
    DateOnly DateOfBirth,
    byte? Gender,
    string? Category,
    string? BloodGroup,
    string? PhotoUrl,
    string? ApaarId,
    string? UdisePen,
    string? Mobile,
    string? Email,
    string? Address,
    string? GuardianName,
    string? GuardianPhone,
    string? GuardianRelation,
    string? GuardianEmail,
    string? GuardianOccupation,
    string? DirectAdmissionReason,
    long? ApplicationId,
    List<string>? DocumentTypes,
    bool AllowDuplicate = false,
    bool AllowUnderage = false);

public record UpdateStudentRequest(
    string FirstName,
    string? LastName,
    DateOnly DateOfBirth,
    byte? Gender,
    string? Category,
    string? BloodGroup,
    string? PhotoUrl,
    string? ApaarId,
    string? UdisePen,
    string? Mobile,
    string? Email,
    string? Address);

public record AddGuardianRequest(string FullName, string Relation, string Phone, string? Email, string? Occupation, bool IsPrimary);
public record AddEnrollmentRequest(int CampusId, int AcademicYearId, long ProgramId, long? SectionId, string? RollNo, bool IsCurrent = true);
public record AddStudentDocumentRequest(string DocumentType, string? FilePath, string? Remarks);
public record UpdateStudentDocumentRequest(byte VerificationStatus, string? Remarks, string? FilePath);
public record ChangeStudentStatusRequest(StudentStatus Status, string Reason);

public record BulkStudentRow(
    string? FirstName,
    string? LastName,
    string? DateOfBirth,
    string? Gender,
    string? Category,
    string? Mobile,
    string? Email,
    string? ProgramName,
    string? SectionName,
    string? RollNo,
    string? GuardianName,
    string? GuardianPhone,
    string? GuardianRelation,
    string? ApaarId,
    string? UdisePen);

public record BulkImportStudentsRequest(
    int CampusId,
    int AcademicYearId,
    string? DirectAdmissionReason,
    bool AllowDuplicate,
    List<BulkStudentRow> Rows);

[ApiController]
[Route("api/v1/sis/students")]
public class StudentsController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly ITenantContext _tenant;

    public StudentsController(IAppDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    [HttpGet("stats")]
    [HasPermission(Permissions.StudentsView)]
    public async Task<IActionResult> GetStats()
    {
        var activeCount = await _db.Students.CountAsync(s => s.Status == StudentStatus.Active);
        var currentAyId = await _db.AcademicYears.Where(a => a.IsCurrent).Select(a => a.Id).FirstOrDefaultAsync();
        var newThisSessionCount = currentAyId > 0
            ? await _db.Enrollments.Where(e => e.AcademicYearId == currentAyId && e.IsCurrent).Select(e => e.StudentId).Distinct().CountAsync()
            : 0;
        var docsPendingCount = await _db.StudentDocuments
            .Where(d => d.VerificationStatus == 1 || d.VerificationStatus == 2)
            .Select(d => d.StudentId)
            .Distinct()
            .CountAsync();

        return Ok(new { activeCount, newThisSessionCount, docsPendingCount });
    }

    [HttpGet]
    [HasPermission(Permissions.StudentsView)]
    public async Task<IActionResult> List(
        [FromQuery] PagedQuery query,
        [FromQuery] int? academicYearId,
        [FromQuery] long? programId,
        [FromQuery] long? sectionId,
        [FromQuery] StudentStatus? status,
        [FromQuery] bool? docsPending)
    {
        var q = BuildStudentQuery(query.Search, academicYearId, programId, sectionId, status, docsPending);
        var total = await q.CountAsync();
        var studentIds = await q.OrderByDescending(s => s.CreatedAt)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(s => s.Id)
            .ToListAsync();

        var items = await ProjectStudentsAsync(studentIds);
        return Ok(new PagedResult<object>(items, total, query.Page, query.PageSize));
    }

    [HttpGet("export")]
    [HasPermission(Permissions.StudentsView)]
    public async Task<IActionResult> Export(
        [FromQuery] string? search,
        [FromQuery] int? academicYearId,
        [FromQuery] long? programId,
        [FromQuery] long? sectionId,
        [FromQuery] StudentStatus? status,
        [FromQuery] bool? docsPending)
    {
        var q = BuildStudentQuery(search, academicYearId, programId, sectionId, status, docsPending);
        var studentIds = await q.OrderByDescending(s => s.CreatedAt).Select(s => s.Id).ToListAsync();
        var items = await ProjectStudentsAsync(studentIds);
        return Ok(items);
    }

    [HttpGet("{id:long}")]
    [HasPermission(Permissions.StudentsView)]
    public async Task<IActionResult> GetById(long id)
    {
        var student = await _db.Students
            .Include(s => s.Enrollments)
            .Include(s => s.StudentGuardians).ThenInclude(sg => sg.Guardian)
            .Include(s => s.Documents)
            .Include(s => s.StatusHistories)
            .FirstOrDefaultAsync(s => s.Id == id);
        if (student is null) return NotFound();

        var guardianIds = student.StudentGuardians.Select(sg => sg.GuardianId).ToList();
        var siblings = guardianIds.Count > 0
            ? await _db.StudentGuardians
                .Where(sg => guardianIds.Contains(sg.GuardianId) && sg.StudentId != student.Id)
                .Include(sg => sg.Student)
                .Select(sg => new
                {
                    sg.StudentId,
                    AdmissionNo = sg.Student!.AdmissionNo,
                    FullName = (sg.Student.FirstName + " " + (sg.Student.LastName ?? "")).Trim(),
                    Status = sg.Student.Status.ToString()
                })
                .Distinct()
                .ToListAsync()
            : [];

        // Cross-module live summaries (SIS as single source of truth)
        var totalSessions = await _db.StudentAttendances.CountAsync(a => a.StudentId == id);
        var presentCount = await _db.StudentAttendances.CountAsync(a => a.StudentId == id && a.Status == Domain.Modules.Attendance.AttendanceStatus.Present);
        var attendancePct = totalSessions > 0 ? Math.Round(presentCount * 100.0 / totalSessions, 1) : 0;

        var demands = await _db.StudentDemands.Where(d => d.StudentId == id).ToListAsync();
        var totalDue = demands.Sum(d => Math.Max(0m, d.Amount - d.ConcessionAmount - d.PaidAmount));
        var totalPaid = demands.Sum(d => d.PaidAmount);

        return Ok(new
        {
            student.Id,
            student.CampusId,
            student.AdmissionNo,
            student.FirstName,
            student.LastName,
            FullName = (student.FirstName + " " + (student.LastName ?? "")).Trim(),
            student.DateOfBirth,
            student.Gender,
            student.Category,
            student.BloodGroup,
            student.PhotoUrl,
            student.ApplicationId,
            student.ApaarId,
            student.UdisePen,
            student.DirectAdmissionReason,
            student.Mobile,
            student.Email,
            student.Address,
            student.AdmissionDate,
            Status = student.Status.ToString(),
            StatusCode = (byte)student.Status,
            Enrollments = student.Enrollments
                .OrderByDescending(e => e.IsCurrent)
                .ThenByDescending(e => e.AcademicYearId)
                .Select(e => new { e.Id, e.CampusId, e.AcademicYearId, e.ProgramId, e.TermId, e.SectionId, e.RollNo, e.IsCurrent })
                .ToList(),
            Guardians = student.StudentGuardians.Select(sg => new
            {
                sg.Id,
                sg.GuardianId,
                sg.IsPrimary,
                sg.Guardian?.FullName,
                sg.Guardian?.Relation,
                sg.Guardian?.Phone,
                sg.Guardian?.Email,
                sg.Guardian?.Occupation
            }).ToList(),
            Siblings = siblings,
            Documents = student.Documents
                .OrderBy(d => d.Id)
                .Select(d => new { d.Id, d.DocumentType, d.FilePath, d.VerificationStatus, d.Remarks })
                .ToList(),
            StatusHistories = student.StatusHistories
                .OrderByDescending(h => h.ChangedOn)
                .Select(h => new { h.Id, h.FromStatus, h.ToStatus, h.Reason, h.ChangedByName, h.ChangedOn })
                .ToList(),
            Summary = new
            {
                totalSessions,
                presentCount,
                attendancePct,
                totalDue,
                totalPaid,
                docsPending = student.Documents.Count(d => d.VerificationStatus == 1 || d.VerificationStatus == 2)
            }
        });
    }

    [HttpPost]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> Create([FromBody] CreateStudentRequest req)
    {
        if (!_tenant.TenantId.HasValue)
        {
            return BadRequest(new ProblemDetails { Title = "Please select an institution (tenant) workspace first." });
        }

        if (!req.ApplicationId.HasValue && string.IsNullOrWhiteSpace(req.DirectAdmissionReason))
        {
            return BadRequest(new ProblemDetails { Title = "Direct admission reason is required when adding a student outside Admissions." });
        }

        var firstName = req.FirstName.Trim();
        var lastName = req.LastName?.Trim();
        var mobile = req.Mobile?.Trim();

        if (!req.AllowDuplicate)
        {
            var dup = await _db.Students.FirstOrDefaultAsync(s =>
                (s.FirstName.ToLower() == firstName.ToLower() && s.DateOfBirth == req.DateOfBirth) ||
                (!string.IsNullOrWhiteSpace(mobile) && s.Mobile == mobile));
            if (dup != null)
            {
                return Conflict(new ProblemDetails
                {
                    Title = $"Possible duplicate student found: {dup.AdmissionNo} ({dup.FirstName} {dup.LastName})."
                });
            }
        }

        // Course age eligibility check
        var program = await _db.Programs.FirstOrDefaultAsync(p => p.Id == req.ProgramId);
        if (program != null && !req.AllowUnderage)
        {
            var age = CalculateAge(req.DateOfBirth);
            var progName = program.Name.ToLowerInvariant();
            if ((progName.Contains("diploma") || progName.Contains("b.tech") || progName.Contains("degree") || progName.Contains("college")) && age < 15)
            {
                return UnprocessableEntity(new ProblemDetails
                {
                    Title = $"Student age ({age} yrs) is below minimum eligibility (15 yrs) for {program.Name}."
                });
            }
        }

        var admissionNo = await NextAdmissionNoAsync();

        var student = new Student
        {
            CampusId = req.CampusId,
            AdmissionNo = admissionNo,
            FirstName = firstName,
            LastName = lastName,
            DateOfBirth = req.DateOfBirth,
            Gender = req.Gender,
            Category = string.IsNullOrWhiteSpace(req.Category) ? null : req.Category.Trim(),
            BloodGroup = string.IsNullOrWhiteSpace(req.BloodGroup) ? null : req.BloodGroup.Trim(),
            PhotoUrl = string.IsNullOrWhiteSpace(req.PhotoUrl) ? null : req.PhotoUrl.Trim(),
            ApplicationId = req.ApplicationId,
            ApaarId = string.IsNullOrWhiteSpace(req.ApaarId) ? null : req.ApaarId.Trim(),
            UdisePen = string.IsNullOrWhiteSpace(req.UdisePen) ? null : req.UdisePen.Trim(),
            DirectAdmissionReason = string.IsNullOrWhiteSpace(req.DirectAdmissionReason) ? null : req.DirectAdmissionReason.Trim(),
            Mobile = mobile,
            Email = req.Email?.Trim(),
            Address = req.Address?.Trim(),
            Status = StudentStatus.Active
        };
        _db.Students.Add(student);
        await _db.SaveChangesAsync();

        _db.Enrollments.Add(new Enrollment
        {
            StudentId = student.Id,
            CampusId = req.CampusId,
            AcademicYearId = req.AcademicYearId,
            ProgramId = req.ProgramId,
            SectionId = req.SectionId,
            RollNo = string.IsNullOrWhiteSpace(req.RollNo) ? null : req.RollNo.Trim(),
            IsCurrent = true
        });

        if (!string.IsNullOrWhiteSpace(req.GuardianName) && !string.IsNullOrWhiteSpace(req.GuardianPhone))
        {
            await LinkGuardianInternalAsync(
                student.Id,
                req.GuardianName.Trim(),
                string.IsNullOrWhiteSpace(req.GuardianRelation) ? "Parent" : req.GuardianRelation.Trim(),
                req.GuardianPhone.Trim(),
                req.GuardianEmail?.Trim(),
                req.GuardianOccupation?.Trim(),
                true);
        }

        var docTypes = (req.DocumentTypes != null && req.DocumentTypes.Count > 0)
            ? req.DocumentTypes
            : ["Birth Certificate", "Transfer Certificate", "ID Proof"];
        foreach (var dt in docTypes.Where(x => !string.IsNullOrWhiteSpace(x)))
        {
            _db.StudentDocuments.Add(new StudentDocument
            {
                StudentId = student.Id,
                DocumentType = dt.Trim(),
                VerificationStatus = 1
            });
        }

        _db.StudentStatusHistories.Add(new StudentStatusHistory
        {
            StudentId = student.Id,
            FromStatus = null,
            ToStatus = StudentStatus.Active.ToString(),
            Reason = string.IsNullOrWhiteSpace(req.DirectAdmissionReason) ? "Admitted" : req.DirectAdmissionReason.Trim(),
            ChangedByUserId = _tenant.UserId,
            ChangedByName = _tenant.UserEmail,
            ChangedOn = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetById), new { id = student.Id }, student);
    }

    [HttpPut("{id:long}")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateStudentRequest req)
    {
        var student = await _db.Students.FirstOrDefaultAsync(s => s.Id == id);
        if (student is null) return NotFound();

        student.FirstName = req.FirstName.Trim();
        student.LastName = req.LastName?.Trim();
        student.DateOfBirth = req.DateOfBirth;
        student.Gender = req.Gender;
        student.Category = string.IsNullOrWhiteSpace(req.Category) ? null : req.Category.Trim();
        student.BloodGroup = string.IsNullOrWhiteSpace(req.BloodGroup) ? null : req.BloodGroup.Trim();
        student.PhotoUrl = string.IsNullOrWhiteSpace(req.PhotoUrl) ? null : req.PhotoUrl.Trim();
        student.ApaarId = string.IsNullOrWhiteSpace(req.ApaarId) ? null : req.ApaarId.Trim();
        student.UdisePen = string.IsNullOrWhiteSpace(req.UdisePen) ? null : req.UdisePen.Trim();
        student.Mobile = req.Mobile?.Trim();
        student.Email = req.Email?.Trim();
        student.Address = req.Address?.Trim();
        student.ModifiedAt = DateTime.UtcNow;
        student.ModifiedBy = _tenant.UserId;

        await _db.SaveChangesAsync();
        return Ok(new { student.Id });
    }

    [HttpPost("{id:long}/guardians")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> AddGuardian(long id, [FromBody] AddGuardianRequest req)
    {
        var student = await _db.Students.FirstOrDefaultAsync(s => s.Id == id);
        if (student is null) return NotFound();

        await LinkGuardianInternalAsync(id, req.FullName.Trim(), req.Relation.Trim(), req.Phone.Trim(), req.Email?.Trim(), req.Occupation?.Trim(), req.IsPrimary);
        await _db.SaveChangesAsync();
        return Ok(new { linked = true });
    }

    [HttpPost("{id:long}/enrollments")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> AddEnrollment(long id, [FromBody] AddEnrollmentRequest req)
    {
        var student = await _db.Students.Include(s => s.Enrollments).FirstOrDefaultAsync(s => s.Id == id);
        if (student is null) return NotFound();

        if (req.IsCurrent)
        {
            foreach (var existing in student.Enrollments.Where(e => e.IsCurrent))
            {
                existing.IsCurrent = false;
            }
        }

        var enrollment = new Enrollment
        {
            StudentId = id,
            CampusId = req.CampusId > 0 ? req.CampusId : student.CampusId,
            AcademicYearId = req.AcademicYearId,
            ProgramId = req.ProgramId,
            SectionId = req.SectionId,
            RollNo = string.IsNullOrWhiteSpace(req.RollNo) ? null : req.RollNo.Trim(),
            IsCurrent = req.IsCurrent
        };
        _db.Enrollments.Add(enrollment);
        await _db.SaveChangesAsync();
        return Ok(enrollment);
    }

    [HttpPost("{id:long}/documents")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> AddDocument(long id, [FromBody] AddStudentDocumentRequest req)
    {
        if (!await _db.Students.AnyAsync(s => s.Id == id)) return NotFound();

        var doc = new StudentDocument
        {
            StudentId = id,
            DocumentType = req.DocumentType.Trim(),
            FilePath = string.IsNullOrWhiteSpace(req.FilePath) ? null : req.FilePath.Trim(),
            VerificationStatus = string.IsNullOrWhiteSpace(req.FilePath) ? (byte)1 : (byte)2,
            Remarks = req.Remarks?.Trim()
        };
        _db.StudentDocuments.Add(doc);
        await _db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpPatch("{id:long}/documents/{docId:long}")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> UpdateDocument(long id, long docId, [FromBody] UpdateStudentDocumentRequest req)
    {
        var doc = await _db.StudentDocuments.FirstOrDefaultAsync(d => d.Id == docId && d.StudentId == id);
        if (doc is null) return NotFound();

        doc.VerificationStatus = req.VerificationStatus;
        if (req.Remarks != null) doc.Remarks = req.Remarks.Trim();
        if (req.FilePath != null) doc.FilePath = req.FilePath.Trim();
        doc.ModifiedAt = DateTime.UtcNow;
        doc.ModifiedBy = _tenant.UserId;
        await _db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpPost("{id:long}/change-status")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> ChangeStatus(long id, [FromBody] ChangeStudentStatusRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Reason))
        {
            return BadRequest(new ProblemDetails { Title = "Reason is required for status change." });
        }

        var student = await _db.Students.FirstOrDefaultAsync(s => s.Id == id);
        if (student is null) return NotFound();

        var prev = student.Status.ToString();
        student.Status = req.Status;
        student.ModifiedAt = DateTime.UtcNow;
        student.ModifiedBy = _tenant.UserId;

        _db.StudentStatusHistories.Add(new StudentStatusHistory
        {
            StudentId = id,
            FromStatus = prev,
            ToStatus = req.Status.ToString(),
            Reason = req.Reason.Trim(),
            ChangedByUserId = _tenant.UserId,
            ChangedByName = _tenant.UserEmail,
            ChangedOn = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        return Ok(new { student.Id, Status = student.Status.ToString() });
    }

    [HttpPost("bulk")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> BulkImport([FromBody] BulkImportStudentsRequest req)
    {
        if (!_tenant.TenantId.HasValue)
        {
            return BadRequest(new ProblemDetails { Title = "Please select an institution (tenant) workspace first." });
        }
        if (req.Rows is null || req.Rows.Count == 0)
        {
            return BadRequest(new ProblemDetails { Title = "No rows provided for import." });
        }

        var campusId = req.CampusId > 0 ? req.CampusId : await _db.Campuses.Select(c => c.Id).FirstOrDefaultAsync();
        var ayId = req.AcademicYearId > 0 ? req.AcademicYearId : await _db.AcademicYears.OrderByDescending(a => a.IsCurrent).Select(a => a.Id).FirstOrDefaultAsync();

        var programs = await _db.Programs.Select(p => new { p.Id, p.Name, p.Code }).ToListAsync();
        var progMap = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        foreach (var p in programs)
        {
            if (!string.IsNullOrWhiteSpace(p.Name)) progMap.TryAdd(p.Name.Trim(), p.Id);
            if (!string.IsNullOrWhiteSpace(p.Code)) progMap.TryAdd(p.Code.Trim(), p.Id);
        }

        var sections = await _db.Sections.Select(s => new { s.Id, s.ProgramId, s.Name }).ToListAsync();
        var existingMobiles = (await _db.Students.Where(s => s.Mobile != null).Select(s => s.Mobile!).ToListAsync())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var imported = 0;
        var errors = new List<object>();

        for (var i = 0; i < req.Rows.Count; i++)
        {
            var rowNum = i + 1;
            var r = req.Rows[i];
            var firstName = r.FirstName?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(firstName))
            {
                errors.Add(new { row = rowNum, message = "FirstName is required." });
                continue;
            }
            if (!DateOnly.TryParse(r.DateOfBirth, out var dob))
            {
                errors.Add(new { row = rowNum, message = "Valid DateOfBirth (YYYY-MM-DD) is required." });
                continue;
            }
            if (string.IsNullOrWhiteSpace(r.ProgramName) || !progMap.TryGetValue(r.ProgramName.Trim(), out var programId))
            {
                errors.Add(new { row = rowNum, message = $"Course '{r.ProgramName}' not found." });
                continue;
            }

            var mobile = r.Mobile?.Trim();
            if (!req.AllowDuplicate && !string.IsNullOrWhiteSpace(mobile) && existingMobiles.Contains(mobile))
            {
                errors.Add(new { row = rowNum, message = $"Duplicate mobile number {mobile}." });
                continue;
            }

            long? sectionId = null;
            if (!string.IsNullOrWhiteSpace(r.SectionName))
            {
                sectionId = sections.FirstOrDefault(s => s.ProgramId == programId && s.Name.Equals(r.SectionName.Trim(), StringComparison.OrdinalIgnoreCase))?.Id;
            }

            byte? gender = r.Gender?.Trim().ToLowerInvariant() switch
            {
                "male" or "m" or "1" => 1,
                "female" or "f" or "2" => 2,
                "other" or "o" or "3" => 3,
                _ => null
            };

            var admNo = await NextAdmissionNoAsync();
            var student = new Student
            {
                CampusId = campusId,
                AdmissionNo = admNo,
                FirstName = firstName,
                LastName = r.LastName?.Trim(),
                DateOfBirth = dob,
                Gender = gender,
                Category = r.Category?.Trim(),
                Mobile = mobile,
                Email = r.Email?.Trim(),
                ApaarId = r.ApaarId?.Trim(),
                UdisePen = r.UdisePen?.Trim(),
                DirectAdmissionReason = string.IsNullOrWhiteSpace(req.DirectAdmissionReason) ? "Bulk SIS import" : req.DirectAdmissionReason.Trim(),
                Status = StudentStatus.Active
            };
            _db.Students.Add(student);
            await _db.SaveChangesAsync();

            _db.Enrollments.Add(new Enrollment
            {
                StudentId = student.Id,
                CampusId = campusId,
                AcademicYearId = ayId,
                ProgramId = programId,
                SectionId = sectionId,
                RollNo = r.RollNo?.Trim(),
                IsCurrent = true
            });

            if (!string.IsNullOrWhiteSpace(r.GuardianName) && !string.IsNullOrWhiteSpace(r.GuardianPhone))
            {
                await LinkGuardianInternalAsync(
                    student.Id,
                    r.GuardianName.Trim(),
                    string.IsNullOrWhiteSpace(r.GuardianRelation) ? "Parent" : r.GuardianRelation.Trim(),
                    r.GuardianPhone.Trim(),
                    null,
                    null,
                    true);
            }

            _db.StudentStatusHistories.Add(new StudentStatusHistory
            {
                StudentId = student.Id,
                FromStatus = null,
                ToStatus = StudentStatus.Active.ToString(),
                Reason = "Bulk SIS import",
                ChangedByUserId = _tenant.UserId,
                ChangedByName = _tenant.UserEmail,
                ChangedOn = DateTime.UtcNow
            });

            if (!string.IsNullOrWhiteSpace(mobile)) existingMobiles.Add(mobile);
            imported++;
        }

        await _db.SaveChangesAsync();
        return Ok(new { importedCount = imported, skippedCount = errors.Count, errors });
    }

    [HttpDelete("{id:long}")]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> SoftDelete(long id)
    {
        var student = await _db.Students.FirstOrDefaultAsync(s => s.Id == id);
        if (student is null) return NotFound();
        student.IsDeleted = true;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private IQueryable<Student> BuildStudentQuery(
        string? search,
        int? academicYearId,
        long? programId,
        long? sectionId,
        StudentStatus? status,
        bool? docsPending)
    {
        var q = _db.Students.AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            q = q.Where(st =>
                st.FirstName.ToLower().Contains(s) ||
                (st.LastName != null && st.LastName.ToLower().Contains(s)) ||
                st.AdmissionNo.ToLower().Contains(s) ||
                (st.Mobile != null && st.Mobile.Contains(s)) ||
                st.Enrollments.Any(e => e.IsCurrent && e.RollNo != null && e.RollNo.ToLower().Contains(s)) ||
                st.StudentGuardians.Any(sg => sg.Guardian != null && (sg.Guardian.FullName.ToLower().Contains(s) || sg.Guardian.Phone.Contains(s))));
        }

        if (status.HasValue) q = q.Where(st => st.Status == status.Value);

        if (academicYearId.HasValue || programId.HasValue || sectionId.HasValue)
        {
            q = q.Where(st => st.Enrollments.Any(e =>
                e.IsCurrent &&
                (!academicYearId.HasValue || e.AcademicYearId == academicYearId.Value) &&
                (!programId.HasValue || e.ProgramId == programId.Value) &&
                (!sectionId.HasValue || e.SectionId == sectionId.Value)));
        }

        if (docsPending == true)
        {
            q = q.Where(st => st.Documents.Any(d => d.VerificationStatus == 1 || d.VerificationStatus == 2));
        }

        return q;
    }

    private async Task<List<object>> ProjectStudentsAsync(List<long> studentIds)
    {
        if (studentIds.Count == 0) return [];

        var list = await _db.Students
            .Where(st => studentIds.Contains(st.Id))
            .Select(st => new
            {
                st.Id,
                st.AdmissionNo,
                st.FirstName,
                st.LastName,
                FullName = (st.FirstName + " " + (st.LastName ?? "")).Trim(),
                st.DateOfBirth,
                st.Gender,
                st.Category,
                st.PhotoUrl,
                st.ApaarId,
                st.UdisePen,
                st.Mobile,
                st.Email,
                Status = st.Status.ToString(),
                st.AdmissionDate,
                st.CampusId,
                CurrentEnrollment = st.Enrollments
                    .Where(e => e.IsCurrent)
                    .Select(e => new { e.AcademicYearId, e.ProgramId, e.SectionId, e.RollNo })
                    .FirstOrDefault(),
                PrimaryGuardian = st.StudentGuardians
                    .OrderByDescending(sg => sg.IsPrimary)
                    .Where(sg => sg.Guardian != null)
                    .Select(sg => new { sg.Guardian!.FullName, sg.Guardian.Phone, sg.Guardian.Relation })
                    .FirstOrDefault(),
                DocsPendingCount = st.Documents.Count(d => d.VerificationStatus == 1 || d.VerificationStatus == 2)
            })
            .ToListAsync();

        var order = studentIds.Select((id, idx) => (id, idx)).ToDictionary(x => x.id, x => x.idx);
        return list.OrderBy(x => order[x.Id]).Cast<object>().ToList();
    }

    private async Task LinkGuardianInternalAsync(long studentId, string fullName, string relation, string phone, string? email, string? occupation, bool isPrimary)
    {
        // Reuse existing guardian with same phone for automatic sibling linking
        var guardian = await _db.Guardians.FirstOrDefaultAsync(g => g.Phone == phone);
        if (guardian is null)
        {
            guardian = new Guardian
            {
                FullName = fullName,
                Relation = relation,
                Phone = phone,
                Email = email,
                Occupation = occupation
            };
            _db.Guardians.Add(guardian);
            await _db.SaveChangesAsync();
        }

        if (!await _db.StudentGuardians.AnyAsync(sg => sg.StudentId == studentId && sg.GuardianId == guardian.Id))
        {
            _db.StudentGuardians.Add(new StudentGuardian
            {
                StudentId = studentId,
                GuardianId = guardian.Id,
                IsPrimary = isPrimary
            });
        }
    }

    private async Task<string> NextAdmissionNoAsync()
    {
        var tenantId = _tenant.TenantId ?? 0;
        var seq = await _db.NumberSequences.FirstOrDefaultAsync(s => s.TenantId == tenantId && s.Key == "ADMISSION");
        if (seq is null)
        {
            seq = new NumberSequence { TenantId = tenantId, Key = "ADMISSION", Prefix = "ADM-26-", NextNumber = 1, Padding = 4 };
            _db.NumberSequences.Add(seq);
        }
        var admissionNo = $"{seq.Prefix}{seq.NextNumber.ToString($"D{seq.Padding}")}";
        seq.NextNumber++;
        return admissionNo;
    }

    private static int CalculateAge(DateOnly dob)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var age = today.Year - dob.Year;
        if (dob > today.AddYears(-age)) age--;
        return age;
    }
}
