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

public record CreateEnquiryRequest(int CampusId, int AcademicYearId, string StudentName, string GuardianName, string Phone, string? Email, long? ProgramId, string? Notes);
public record CreateFollowUpRequest(string Mode, string Notes, DateTime? NextFollowUpDate);
public record AdmitApplicationRequest(long? SectionId, string? RollNo);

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

    [HttpGet("enquiries")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetEnquiries([FromQuery] PagedQuery query)
    {
        var q = _db.Enquiries.AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim().ToLower();
            q = q.Where(e => e.StudentName.ToLower().Contains(s) || e.Phone.Contains(s) || e.EnquiryNo.ToLower().Contains(s));
        }

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(e => e.CreatedAt)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync();

        return Ok(new PagedResult<Enquiry>(items, total, query.Page, query.PageSize));
    }

    [HttpPost("enquiries")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> CreateEnquiry([FromBody] CreateEnquiryRequest req)
    {
        var seqNo = await NextSequenceAsync("ENQUIRY", "ENQ-");
        var enquiry = new Enquiry
        {
            CampusId = req.CampusId,
            AcademicYearId = req.AcademicYearId,
            EnquiryNo = seqNo,
            StudentName = req.StudentName.Trim(),
            GuardianName = req.GuardianName.Trim(),
            Phone = req.Phone.Trim(),
            Email = req.Email?.Trim(),
            ProgramId = req.ProgramId,
            Notes = req.Notes,
            Status = EnquiryStatus.New
        };
        _db.Enquiries.Add(enquiry);
        await _db.SaveChangesAsync();
        return Ok(enquiry);
    }

    [HttpPost("enquiries/{id:long}/follow-ups")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> AddFollowUp(long id, [FromBody] CreateFollowUpRequest req)
    {
        var enq = await _db.Enquiries.FirstOrDefaultAsync(e => e.Id == id);
        if (enq is null) return NotFound();

        var followUp = new FollowUp
        {
            EnquiryId = id,
            FollowUpDate = DateTime.UtcNow,
            Mode = req.Mode,
            Notes = req.Notes,
            NextFollowUpDate = req.NextFollowUpDate
        };
        enq.Status = EnquiryStatus.FollowUp;
        enq.NextFollowUpDate = req.NextFollowUpDate;
        _db.FollowUps.Add(followUp);
        await _db.SaveChangesAsync();
        return Ok(followUp);
    }

    [HttpPost("enquiries/{id:long}/convert-to-application")]
    [HasPermission(Permissions.AdmissionsManage)]
    public async Task<IActionResult> ConvertToApplication(long id, [FromQuery] long programId)
    {
        var enq = await _db.Enquiries.FirstOrDefaultAsync(e => e.Id == id);
        if (enq is null) return NotFound();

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
            DateOfBirth = new DateOnly(2012, 1, 1),
            GuardianName = enq.GuardianName,
            Phone = enq.Phone,
            Email = enq.Email,
            ProgramId = programId > 0 ? programId : (enq.ProgramId ?? 0),
            Status = ApplicationStatus.Submitted
        };
        enq.Status = EnquiryStatus.Applied;
        _db.Applications.Add(app);
        await _db.SaveChangesAsync();
        return Ok(app);
    }

    [HttpGet("applications")]
    [HasPermission(Permissions.AdmissionsView)]
    public async Task<IActionResult> GetApplications() =>
        Ok(await _db.Applications.OrderByDescending(a => a.CreatedAt).ToListAsync());

    [HttpPost("applications/{id:long}/approve")]
    [HasPermission(Permissions.AdmissionsApprove)]
    public async Task<IActionResult> ApproveApplication(long id)
    {
        var app = await _db.Applications.FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        app.Status = ApplicationStatus.Approved;
        await _db.SaveChangesAsync();
        return Ok(app);
    }

    [HttpPost("applications/{id:long}/admit")]
    [HasPermission(Permissions.AdmissionsApprove)]
    public async Task<IActionResult> AdmitApplication(long id, [FromBody] AdmitApplicationRequest req)
    {
        var app = await _db.Applications.FirstOrDefaultAsync(a => a.Id == id);
        if (app is null) return NotFound();
        if (app.Status == ApplicationStatus.Admitted)
        {
            return Conflict(new ProblemDetails { Title = "Application is already admitted." });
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

        app.Status = ApplicationStatus.Admitted;
        app.AdmittedStudentId = student.Id;
        await _db.SaveChangesAsync();

        return Ok(new { application = app, student });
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
