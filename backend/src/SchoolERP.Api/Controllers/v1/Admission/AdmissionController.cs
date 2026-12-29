using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Models;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Admission;
using SchoolERP.Domain.Modules.Core;
using SchoolERP.Domain.Modules.Sis;

namespace SchoolERP.Api.Controllers.v1.Admission;

public record CreateLeadSourceRequest(string Name);
public record CreateEnquiryRequest(
    int CampusId,
    int AcademicYearId,
    string StudentName,
    string GuardianName,
    string Phone,
    string? Email,
    long? ProgramId,
    long? LeadSourceId,
    long? AssignedToUserId,
    string? Notes,
    DateTime? NextFollowUpDate,
    bool AllowDuplicate = false);
public record BulkEnquiryRow(
    string? StudentName,
    string? GuardianName,
    string? Phone,
    string? Email,
    string? ProgramName,
    string? LeadSourceName,
    DateTime? NextFollowUpDate,
    string? Notes);
public record BulkImportEnquiriesRequest(
    int CampusId,
    int AcademicYearId,
    bool AllowDuplicate,
    List<BulkEnquiryRow> Rows);
public record BulkImportRowError(int Row, string Message);
public record CreateFollowUpRequest(string Mode, string Notes, string? Outcome, DateTime? NextFollowUpDate, EnquiryStatus? NextStatus);
public record MarkLostRequest(string Reason);
public record ConvertToApplicationRequest(long ProgramId, DateOnly? DateOfBirth, byte? Gender);
public record RejectApplicationRequest(string? Remarks);
public record AdmitApplicationRequest(long? SectionId, string? RollNo);
public record DocumentActionRequest(string? Remarks);
public record UpsertSeatMatrixRequest(int AcademicYearId, long ProgramId, string Category, int TotalSeats);

[ApiController]
[Route("api/v1/admission")]
public class AdmissionController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly ITenantContext _tenant;

    public AdmissionController(IAppDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    [HttpGet("dashboard")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetDashboard()
    {
        var today = DateTime.UtcNow.Date;
        var tomorrow = today.AddDays(1);

        var enquiries = _db.Enquiries.AsQueryable();
        var newCount = await enquiries.CountAsync(e => e.Status == EnquiryStatus.New);
        var openCount = await enquiries.CountAsync(e => e.Status != EnquiryStatus.Converted && e.Status != EnquiryStatus.Lost);
        var dueTodayCount = await enquiries.CountAsync(e =>
            e.Status != EnquiryStatus.Converted && e.Status != EnquiryStatus.Lost &&
            e.NextFollowUpDate.HasValue && e.NextFollowUpDate.Value >= today && e.NextFollowUpDate.Value < tomorrow);
        var overdueCount = await enquiries.CountAsync(e =>
            e.Status != EnquiryStatus.Converted && e.Status != EnquiryStatus.Lost &&
            e.NextFollowUpDate.HasValue && e.NextFollowUpDate.Value < today);
        var convertedCount = await enquiries.CountAsync(e => e.Status == EnquiryStatus.Converted);
        var admittedCount = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Admitted);

        return Ok(new { newCount, openCount, dueTodayCount, overdueCount, convertedCount, admittedCount });
    }

    [HttpGet("sources")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetSources()
    {
        var list = await _db.LeadSources.OrderBy(s => s.Name).ToListAsync();
        if (list.Count == 0 && _tenant.TenantId.HasValue)
        {
            var defaults = new[] { "Walk-in", "Phone", "Website", "Referral", "Campaign" };
            foreach (var name in defaults)
            {
                _db.LeadSources.Add(new LeadSource { Name = name });
            }
            await _db.SaveChangesAsync();
            list = await _db.LeadSources.OrderBy(s => s.Name).ToListAsync();
        }
        return Ok(list);
    }

    [HttpPost("sources")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> CreateSource([FromBody] CreateLeadSourceRequest req)
    {
        var src = new LeadSource { Name = req.Name.Trim() };
        _db.LeadSources.Add(src);
        await _db.SaveChangesAsync();
        return Ok(src);
    }

    [HttpGet("enquiries")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetEnquiries(
        [FromQuery] PagedQuery query,
        [FromQuery] EnquiryStatus? status,
        [FromQuery] long? programId,
        [FromQuery] long? leadSourceId,
        [FromQuery] long? assignedToUserId,
        [FromQuery] string? dueFilter)
    {
        var q = BuildEnquiryQuery(query.Search, status, programId, leadSourceId, assignedToUserId, dueFilter);
        var total = await q.CountAsync();
        var items = await q.OrderByDescending(e => e.CreatedAt)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync();

        return Ok(new PagedResult<Enquiry>(items, total, query.Page, query.PageSize));
    }

    [HttpGet("enquiries/export")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> ExportEnquiries(
        [FromQuery] string? search,
        [FromQuery] EnquiryStatus? status,
        [FromQuery] long? programId,
        [FromQuery] long? leadSourceId,
        [FromQuery] long? assignedToUserId,
        [FromQuery] string? dueFilter)
    {
        var q = BuildEnquiryQuery(search, status, programId, leadSourceId, assignedToUserId, dueFilter);
        var items = await q.OrderByDescending(e => e.CreatedAt).ToListAsync();
        return Ok(items);
    }

    [HttpPost("enquiries/bulk")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> BulkImportEnquiries([FromBody] BulkImportEnquiriesRequest req)
    {
        if (!_tenant.TenantId.HasValue)
        {
            return BadRequest(new ProblemDetails { Title = "Please select an institution (tenant) workspace before importing enquiries." });
        }

        if (req.Rows is null || req.Rows.Count == 0)
        {
            return BadRequest(new ProblemDetails { Title = "No rows provided for import." });
        }

        var campusId = req.CampusId > 0
            ? req.CampusId
            : await _db.Campuses.Select(c => c.Id).FirstOrDefaultAsync();
        var academicYearId = req.AcademicYearId > 0
            ? req.AcademicYearId
            : await _db.AcademicYears.OrderByDescending(a => a.IsCurrent).Select(a => a.Id).FirstOrDefaultAsync();

        if (campusId <= 0 || academicYearId <= 0)
        {
            return BadRequest(new ProblemDetails { Title = "Campus and Academic Year must be configured in Institution Masters first." });
        }

        var programs = await _db.Programs.Select(p => new { p.Id, p.Name, p.Code }).ToListAsync();
        var programByName = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        foreach (var p in programs)
        {
            if (!string.IsNullOrWhiteSpace(p.Name)) programByName.TryAdd(p.Name.Trim(), p.Id);
            if (!string.IsNullOrWhiteSpace(p.Code)) programByName.TryAdd(p.Code.Trim(), p.Id);
        }

        var sources = await _db.LeadSources.Select(s => new { s.Id, s.Name }).ToListAsync();
        var sourceByName = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
        foreach (var s in sources)
        {
            if (!string.IsNullOrWhiteSpace(s.Name)) sourceByName.TryAdd(s.Name.Trim(), s.Id);
        }

        var activePhones = (await _db.Enquiries
            .Where(e => e.Status != EnquiryStatus.Lost && e.Status != EnquiryStatus.Converted)
            .Select(e => e.Phone)
            .ToListAsync())
            .Select(p => p.Trim())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var created = new List<Enquiry>();
        var errors = new List<BulkImportRowError>();

        for (var i = 0; i < req.Rows.Count; i++)
        {
            var rowNum = i + 1;
            var row = req.Rows[i];
            var studentName = row.StudentName?.Trim() ?? string.Empty;
            var guardianName = row.GuardianName?.Trim() ?? string.Empty;
            var phone = row.Phone?.Trim() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(studentName) || string.IsNullOrWhiteSpace(guardianName) || string.IsNullOrWhiteSpace(phone))
            {
                errors.Add(new BulkImportRowError(rowNum, "StudentName, GuardianName, and Phone are required."));
                continue;
            }

            if (!req.AllowDuplicate && activePhones.Contains(phone))
            {
                errors.Add(new BulkImportRowError(rowNum, $"Duplicate active enquiry for phone {phone}."));
                continue;
            }

            long? programId = null;
            if (!string.IsNullOrWhiteSpace(row.ProgramName) && programByName.TryGetValue(row.ProgramName.Trim(), out var pid))
            {
                programId = pid;
            }

            long? leadSourceId = null;
            if (!string.IsNullOrWhiteSpace(row.LeadSourceName) && sourceByName.TryGetValue(row.LeadSourceName.Trim(), out var sid))
            {
                leadSourceId = sid;
            }

            var seqNo = await NextSequenceAsync("ENQUIRY", "ENQ-");
            var enquiry = new Enquiry
            {
                CampusId = campusId,
                AcademicYearId = academicYearId,
                EnquiryNo = seqNo,
                StudentName = studentName,
                GuardianName = guardianName,
                Phone = phone,
                Email = string.IsNullOrWhiteSpace(row.Email) ? null : row.Email.Trim(),
                ProgramId = programId,
                LeadSourceId = leadSourceId,
                AssignedToUserId = _tenant.UserId,
                Notes = string.IsNullOrWhiteSpace(row.Notes) ? null : row.Notes.Trim(),
                NextFollowUpDate = row.NextFollowUpDate,
                Status = EnquiryStatus.New
            };
            _db.Enquiries.Add(enquiry);
            created.Add(enquiry);
            activePhones.Add(phone);
        }

        if (created.Count > 0)
        {
            await _db.SaveChangesAsync();
            foreach (var e in created)
            {
                _db.StatusHistories.Add(new StatusHistory
                {
                    EntityType = "Enquiry",
                    EntityId = e.Id,
                    FromStatus = null,
                    ToStatus = "New",
                    ChangedByUserId = _tenant.UserId,
                    ChangedByName = _tenant.UserEmail,
                    ChangedOn = DateTime.UtcNow,
                    Notes = "Bulk imported"
                });
            }
            await _db.SaveChangesAsync();
        }

        return Ok(new { importedCount = created.Count, skippedCount = errors.Count, errors });
    }

    private IQueryable<Enquiry> BuildEnquiryQuery(
        string? search,
        EnquiryStatus? status,
        long? programId,
        long? leadSourceId,
        long? assignedToUserId,
        string? dueFilter)
    {
        var q = _db.Enquiries.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            q = q.Where(e =>
                e.StudentName.ToLower().Contains(s) ||
                e.GuardianName.ToLower().Contains(s) ||
                e.Phone.Contains(s) ||
                e.EnquiryNo.ToLower().Contains(s));
        }
        if (status.HasValue) q = q.Where(e => e.Status == status.Value);
        if (programId.HasValue) q = q.Where(e => e.ProgramId == programId.Value);
        if (leadSourceId.HasValue) q = q.Where(e => e.LeadSourceId == leadSourceId.Value);
        if (assignedToUserId.HasValue) q = q.Where(e => e.AssignedToUserId == assignedToUserId.Value);

        if (!string.IsNullOrWhiteSpace(dueFilter))
        {
            var today = DateTime.UtcNow.Date;
            var tomorrow = today.AddDays(1);
            q = q.Where(e => e.Status != EnquiryStatus.Converted && e.Status != EnquiryStatus.Lost && e.NextFollowUpDate.HasValue);
            if (dueFilter.Equals("today", StringComparison.OrdinalIgnoreCase))
            {
                q = q.Where(e => e.NextFollowUpDate!.Value >= today && e.NextFollowUpDate.Value < tomorrow);
            }
            else if (dueFilter.Equals("overdue", StringComparison.OrdinalIgnoreCase))
            {
                q = q.Where(e => e.NextFollowUpDate!.Value < today);
            }
        }
        return q;
    }

    [HttpPost("enquiries")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> CreateEnquiry([FromBody] CreateEnquiryRequest req)
    {
        if (!_tenant.TenantId.HasValue)
        {
            return BadRequest(new ProblemDetails { Title = "Please select an institution (tenant) workspace before creating an enquiry." });
        }

        var campusId = req.CampusId > 0
            ? req.CampusId
            : await _db.Campuses.Select(c => c.Id).FirstOrDefaultAsync();
        var academicYearId = req.AcademicYearId > 0
            ? req.AcademicYearId
            : await _db.AcademicYears.OrderByDescending(a => a.IsCurrent).Select(a => a.Id).FirstOrDefaultAsync();

        if (campusId <= 0 || academicYearId <= 0)
        {
            return BadRequest(new ProblemDetails { Title = "Campus and Academic Year must be configured in Institution Masters first." });
        }

        var phone = req.Phone.Trim();
        if (!req.AllowDuplicate)
        {
            var dup = await _db.Enquiries.FirstOrDefaultAsync(e =>
                e.Phone == phone && e.Status != EnquiryStatus.Lost && e.Status != EnquiryStatus.Converted);
            if (dup != null)
            {
                return Conflict(new ProblemDetails
                {
                    Title = $"An active enquiry ({dup.EnquiryNo} - {dup.StudentName}) already exists for phone {phone}."
                });
            }
        }

        var seqNo = await NextSequenceAsync("ENQUIRY", "ENQ-");
        var enquiry = new Enquiry
        {
            CampusId = campusId,
            AcademicYearId = academicYearId,
            EnquiryNo = seqNo,
            StudentName = req.StudentName.Trim(),
            GuardianName = req.GuardianName.Trim(),
            Phone = phone,
            Email = req.Email?.Trim(),
            ProgramId = req.ProgramId,
            LeadSourceId = req.LeadSourceId,
            AssignedToUserId = req.AssignedToUserId ?? _tenant.UserId,
            Notes = req.Notes?.Trim(),
            NextFollowUpDate = req.NextFollowUpDate,
            Status = EnquiryStatus.New
        };
        _db.Enquiries.Add(enquiry);
        await _db.SaveChangesAsync();

        await AddHistoryAsync("Enquiry", enquiry.Id, null, nameof(EnquiryStatus.New), "Enquiry created");
        return Ok(enquiry);
    }

    [HttpGet("enquiries/{id:long}/timeline")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetEnquiryTimeline(long id)
    {
        var followUps = await _db.FollowUps
            .Where(f => f.EnquiryId == id)
            .OrderByDescending(f => f.FollowUpDate)
            .ToListAsync();

        var history = await _db.StatusHistories
            .Where(h => h.EntityType == "Enquiry" && h.EntityId == id)
            .OrderByDescending(h => h.ChangedOn)
            .ToListAsync();

        return Ok(new { followUps, history });
    }

    [HttpPost("enquiries/{id:long}/follow-ups")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> AddFollowUp(long id, [FromBody] CreateFollowUpRequest req)
    {
        var enq = await _db.Enquiries.FirstOrDefaultAsync(e => e.Id == id);
        if (enq is null) return NotFound();

        if (enq.Status is EnquiryStatus.Converted or EnquiryStatus.Lost)
        {
            return BadRequest(new ProblemDetails { Title = $"Cannot log follow-up on a closed enquiry ({enq.Status})." });
        }

        var followUp = new FollowUp
        {
            EnquiryId = id,
            FollowUpDate = DateTime.UtcNow,
            Mode = string.IsNullOrWhiteSpace(req.Mode) ? "Call" : req.Mode,
            Notes = req.Notes.Trim(),
            Outcome = req.Outcome,
            NextFollowUpDate = req.NextFollowUpDate
        };

        var fromStatus = enq.Status.ToString();
        if (req.NextStatus.HasValue && req.NextStatus.Value is EnquiryStatus.Contacted or EnquiryStatus.Interested or EnquiryStatus.VisitScheduled)
        {
            enq.Status = req.NextStatus.Value;
        }
        else if (enq.Status == EnquiryStatus.New)
        {
            enq.Status = EnquiryStatus.Contacted;
        }

        enq.NextFollowUpDate = req.NextFollowUpDate;
        _db.FollowUps.Add(followUp);
        await _db.SaveChangesAsync();

        if (fromStatus != enq.Status.ToString())
        {
            await AddHistoryAsync("Enquiry", enq.Id, fromStatus, enq.Status.ToString(), $"Follow-up ({followUp.Mode}): {followUp.Outcome ?? "Logged"}");
        }
        return Ok(followUp);
    }

    [HttpPost("enquiries/{id:long}/mark-lost")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> MarkLost(long id, [FromBody] MarkLostRequest req)
    {
        var enq = await _db.Enquiries.FirstOrDefaultAsync(e => e.Id == id);
        if (enq is null) return NotFound();
        if (enq.Status is EnquiryStatus.Converted or EnquiryStatus.Lost)
        {
            return Conflict(new ProblemDetails { Title = $"Enquiry is already {enq.Status}." });
        }
        if (string.IsNullOrWhiteSpace(req.Reason))
        {
            return BadRequest(new ProblemDetails { Title = "Lost reason is required." });
        }

        var fromStatus = enq.Status.ToString();
        enq.Status = EnquiryStatus.Lost;
        enq.LostReason = req.Reason.Trim();
        enq.NextFollowUpDate = null; // Clear follow-up when enquiry closes
        await _db.SaveChangesAsync();

        await AddHistoryAsync("Enquiry", enq.Id, fromStatus, nameof(EnquiryStatus.Lost), enq.LostReason);
        return Ok(enq);
    }

    [HttpPost("enquiries/{id:long}/convert-to-application")]
    [HttpPost("enquiries/{id:long}/convert")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> ConvertToApplication(long id, [FromQuery] long programId, [FromBody] ConvertToApplicationRequest? req = null)
    {
        var enq = await _db.Enquiries.FirstOrDefaultAsync(e => e.Id == id);
        if (enq is null) return NotFound();
        if (enq.Status is EnquiryStatus.Converted or EnquiryStatus.Lost)
        {
            return Conflict(new ProblemDetails { Title = $"Enquiry is already {enq.Status} and cannot be converted." });
        }

        var resolvedProgramId = req?.ProgramId > 0 ? req.ProgramId : (programId > 0 ? programId : (enq.ProgramId ?? 0));
        if (resolvedProgramId <= 0)
        {
            return BadRequest(new ProblemDetails { Title = "Program / Course is required to convert enquiry." });
        }

        var appNo = await NextSequenceAsync("APPLICATION", "APP-");
        var parts = enq.StudentName.Trim().Split(' ', 2);
        var app = new Domain.Modules.Admission.Application
        {
            CampusId = enq.CampusId,
            AcademicYearId = enq.AcademicYearId,
            EnquiryId = enq.Id,
            ApplicationNo = appNo,
            FirstName = parts[0],
            LastName = parts.Length > 1 ? parts[1] : null,
            DateOfBirth = req?.DateOfBirth ?? new DateOnly(2012, 1, 1),
            Gender = req?.Gender,
            GuardianName = enq.GuardianName,
            Phone = enq.Phone,
            Email = enq.Email,
            ProgramId = resolvedProgramId,
            Status = ApplicationStatus.Submitted
        };

        var fromStatus = enq.Status.ToString();
        enq.Status = EnquiryStatus.Converted;
        enq.NextFollowUpDate = null; // Clear follow-up when enquiry closes

        _db.Applications.Add(app);
        await _db.SaveChangesAsync();

        // Seed standard document checklist
        var defaultDocs = new[] { "Birth Certificate", "Transfer Certificate", "Previous Marksheet", "Passport Photo" };
        foreach (var docName in defaultDocs)
        {
            _db.ApplicationDocuments.Add(new ApplicationDocument
            {
                ApplicationId = app.Id,
                DocumentName = docName,
                Status = DocumentStatus.Pending
            });
        }
        await _db.SaveChangesAsync();

        await AddHistoryAsync("Enquiry", enq.Id, fromStatus, nameof(EnquiryStatus.Converted), $"Converted to {app.ApplicationNo}");
        await AddHistoryAsync("Application", app.Id, null, nameof(ApplicationStatus.Submitted), $"Created from {enq.EnquiryNo}");
        return Ok(app);
    }

    [HttpGet("applications")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetApplications([FromQuery] ApplicationStatus? status, [FromQuery] long? programId, [FromQuery] string? search)
    {
        var q = _db.Applications.AsQueryable();
        if (status.HasValue) q = q.Where(a => a.Status == status.Value);
        if (programId.HasValue) q = q.Where(a => a.ProgramId == programId.Value);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            q = q.Where(a => a.ApplicationNo.ToLower().Contains(s) || a.FirstName.ToLower().Contains(s) || a.Phone.Contains(s));
        }
        return Ok(await q.OrderByDescending(a => a.CreatedAt).ToListAsync());
    }

    [HttpPost("applications/{id:long}/submit")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> SubmitApplication(long id)
    {
        var app = await _db.Applications.FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.Status != ApplicationStatus.Draft)
            return Conflict(new ProblemDetails { Title = $"Only Draft applications can be submitted (current: {app.Status})." });

        app.Status = ApplicationStatus.Submitted;
        await _db.SaveChangesAsync();
        await AddHistoryAsync("Application", app.Id, nameof(ApplicationStatus.Draft), nameof(ApplicationStatus.Submitted), "Application submitted");
        return Ok(app);
    }

    [HttpPost("applications/{id:long}/verify")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> VerifyApplication(long id)
    {
        var app = await _db.Applications.FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.Status != ApplicationStatus.Submitted)
            return Conflict(new ProblemDetails { Title = $"Only Submitted applications can move to Verification (current: {app.Status})." });

        app.Status = ApplicationStatus.Verification;
        await _db.SaveChangesAsync();
        await AddHistoryAsync("Application", app.Id, nameof(ApplicationStatus.Submitted), nameof(ApplicationStatus.Verification), "Moved to document verification");
        return Ok(app);
    }

    [HttpPost("applications/{id:long}/approve")]
    [HasPermission(Permissions.AdmissionsApprove)]
    public async Task<IActionResult> ApproveApplication(long id)
    {
        var app = await _db.Applications.FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.Status is not (ApplicationStatus.Submitted or ApplicationStatus.Verification or ApplicationStatus.Interview or ApplicationStatus.Waitlisted))
        {
            return Conflict(new ProblemDetails { Title = $"Cannot approve application from status {app.Status}." });
        }

        var fromStatus = app.Status.ToString();
        app.Status = ApplicationStatus.Approved;
        await _db.SaveChangesAsync();
        await AddHistoryAsync("Application", app.Id, fromStatus, nameof(ApplicationStatus.Approved), "Application approved");
        return Ok(app);
    }

    [HttpPost("applications/{id:long}/reject")]
    [HasPermission(Permissions.AdmissionsApprove)]
    public async Task<IActionResult> RejectApplication(long id, [FromBody] RejectApplicationRequest? req)
    {
        var app = await _db.Applications.FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.Status is ApplicationStatus.Admitted or ApplicationStatus.Rejected)
        {
            return Conflict(new ProblemDetails { Title = $"Cannot reject application in status {app.Status}." });
        }

        var fromStatus = app.Status.ToString();
        app.Status = ApplicationStatus.Rejected;
        app.Remarks = req?.Remarks?.Trim();
        await _db.SaveChangesAsync();
        await AddHistoryAsync("Application", app.Id, fromStatus, nameof(ApplicationStatus.Rejected), app.Remarks ?? "Application rejected");
        return Ok(app);
    }

    [HttpPost("applications/{id:long}/admit")]
    [HasPermission(Permissions.AdmissionsApprove)]
    public async Task<IActionResult> AdmitApplication(long id, [FromBody] AdmitApplicationRequest req)
    {
        var app = await _db.Applications.FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.Status is not (ApplicationStatus.Approved or ApplicationStatus.FeePending))
        {
            return Conflict(new ProblemDetails { Title = $"Application must be Approved before admission (current: {app.Status})." });
        }

        // Check seat matrix if configured
        var seat = await _db.SeatMatrices.FirstOrDefaultAsync(s =>
            s.AcademicYearId == app.AcademicYearId && s.ProgramId == app.ProgramId && s.Category == "General");
        if (seat != null)
        {
            if (seat.FilledSeats >= seat.TotalSeats)
            {
                return Conflict(new ProblemDetails { Title = "No seats available in General category for this program." });
            }
            seat.FilledSeats++;
        }

        var admissionNo = await NextSequenceAsync("ADMISSION", "ADM-");
        var student = new Student
        {
            CampusId = app.CampusId,
            AdmissionNo = admissionNo,
            FirstName = app.FirstName,
            LastName = app.LastName,
            DateOfBirth = app.DateOfBirth,
            Gender = app.Gender,
            Mobile = app.Phone,
            Email = app.Email,
            Status = StudentStatus.Active
        };
        _db.Students.Add(student);
        await _db.SaveChangesAsync();

        _db.Enrollments.Add(new Enrollment
        {
            StudentId = student.Id,
            CampusId = app.CampusId,
            AcademicYearId = app.AcademicYearId,
            ProgramId = app.ProgramId,
            SectionId = req.SectionId,
            RollNo = req.RollNo,
            IsCurrent = true
        });

        var fromStatus = app.Status.ToString();
        app.Status = ApplicationStatus.Admitted;
        app.AdmittedStudentId = student.Id;
        await _db.SaveChangesAsync();

        await AddHistoryAsync("Application", app.Id, fromStatus, nameof(ApplicationStatus.Admitted), $"Admitted as {admissionNo}");
        return Ok(new { application = app, student });
    }

    [HttpGet("applications/{id:long}/documents")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetApplicationDocuments(long id) =>
        Ok(await _db.ApplicationDocuments.Where(d => d.ApplicationId == id).OrderBy(d => d.Id).ToListAsync());

    [HttpPost("applications/{id:long}/documents/{docId:long}/verify")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> VerifyDocument(long id, long docId, [FromBody] DocumentActionRequest? req)
    {
        var doc = await _db.ApplicationDocuments.FirstOrDefaultAsync(d => d.Id == docId && d.ApplicationId == id);
        if (doc is null) return NotFound();
        doc.Status = DocumentStatus.Verified;
        doc.Remarks = req?.Remarks?.Trim();
        await _db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpPost("applications/{id:long}/documents/{docId:long}/reject")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> RejectDocument(long id, long docId, [FromBody] DocumentActionRequest? req)
    {
        var doc = await _db.ApplicationDocuments.FirstOrDefaultAsync(d => d.Id == docId && d.ApplicationId == id);
        if (doc is null) return NotFound();
        doc.Status = DocumentStatus.Rejected;
        doc.Remarks = req?.Remarks?.Trim();
        await _db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpGet("seat-matrix")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetSeatMatrix([FromQuery] int? academicYearId)
    {
        var q = _db.SeatMatrices.AsQueryable();
        if (academicYearId.HasValue) q = q.Where(s => s.AcademicYearId == academicYearId.Value);
        return Ok(await q.OrderBy(s => s.ProgramId).ThenBy(s => s.Category).ToListAsync());
    }

    [HttpPost("seat-matrix")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> UpsertSeatMatrix([FromBody] UpsertSeatMatrixRequest req)
    {
        var existing = await _db.SeatMatrices.FirstOrDefaultAsync(s =>
            s.AcademicYearId == req.AcademicYearId && s.ProgramId == req.ProgramId && s.Category == req.Category);
        if (existing != null)
        {
            existing.TotalSeats = req.TotalSeats;
        }
        else
        {
            existing = new SeatMatrix
            {
                AcademicYearId = req.AcademicYearId,
                ProgramId = req.ProgramId,
                Category = string.IsNullOrWhiteSpace(req.Category) ? "General" : req.Category.Trim(),
                TotalSeats = req.TotalSeats
            };
            _db.SeatMatrices.Add(existing);
        }
        await _db.SaveChangesAsync();
        return Ok(existing);
    }

    private async Task AddHistoryAsync(string entityType, long entityId, string? fromStatus, string toStatus, string? notes)
    {
        _db.StatusHistories.Add(new StatusHistory
        {
            EntityType = entityType,
            EntityId = entityId,
            FromStatus = fromStatus,
            ToStatus = toStatus,
            ChangedByUserId = _tenant.UserId,
            ChangedByName = _tenant.UserEmail,
            ChangedOn = DateTime.UtcNow,
            Notes = notes
        });
        await _db.SaveChangesAsync();
    }

    private async Task<string> NextSequenceAsync(string key, string fallbackPrefix)
    {
        var tenantId = _tenant.TenantId ?? 0;
        var seq = await _db.NumberSequences.FirstOrDefaultAsync(s => s.TenantId == tenantId && s.Key == key);
        if (seq is null)
        {
            seq = new NumberSequence { TenantId = tenantId, Key = key, Prefix = fallbackPrefix, NextNumber = 1, Padding = 4 };
            _db.NumberSequences.Add(seq);
        }
        var value = $"{seq.Prefix}{seq.NextNumber.ToString($"D{seq.Padding}")}";
        seq.NextNumber++;
        return value;
    }
}
