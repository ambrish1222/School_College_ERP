using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Models;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Core;
using SchoolERP.Domain.Modules.Sis;

namespace SchoolERP.Api.Controllers.v1.Sis;

public record CreateStudentRequest(
    int CampusId,
    int AcademicYearId,
    long ProgramId,
    long? SectionId,
    string FirstName,
    string? LastName,
    DateOnly DateOfBirth,
    byte? Gender,
    string? Mobile,
    string? Email,
    string? Address,
    string? GuardianName,
    string? GuardianPhone);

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

    [HttpGet]
    [HasPermission(Permissions.StudentsView)]
    public async Task<IActionResult> List([FromQuery] PagedQuery query)
    {
        var q = _db.Students.AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var s = query.Search.Trim().ToLower();
            q = q.Where(st =>
                st.FirstName.ToLower().Contains(s) ||
                (st.LastName != null && st.LastName.ToLower().Contains(s)) ||
                st.AdmissionNo.ToLower().Contains(s) ||
                (st.Mobile != null && st.Mobile.Contains(s)));
        }

        var total = await q.CountAsync();
        var students = await q.OrderByDescending(st => st.CreatedAt)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(st => new
            {
                st.Id,
                st.AdmissionNo,
                st.FirstName,
                st.LastName,
                FullName = (st.FirstName + " " + (st.LastName ?? "")).Trim(),
                st.DateOfBirth,
                st.Gender,
                st.Mobile,
                st.Email,
                Status = st.Status.ToString(),
                st.AdmissionDate,
                st.CampusId
            })
            .ToListAsync();

        return Ok(new PagedResult<object>(students.Cast<object>().ToList(), total, query.Page, query.PageSize));
    }

    [HttpGet("{id:long}")]
    [HasPermission(Permissions.StudentsView)]
    public async Task<IActionResult> GetById(long id)
    {
        var student = await _db.Students
            .Include(s => s.Enrollments)
            .Include(s => s.StudentGuardians).ThenInclude(sg => sg.Guardian)
            .FirstOrDefaultAsync(s => s.Id == id);
        if (student is null) return NotFound();
        return Ok(student);
    }

    [HttpPost]
    [HasPermission(Permissions.StudentsManage)]
    public async Task<IActionResult> Create([FromBody] CreateStudentRequest req)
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

        var student = new Student
        {
            CampusId = req.CampusId,
            AdmissionNo = admissionNo,
            FirstName = req.FirstName.Trim(),
            LastName = req.LastName?.Trim(),
            DateOfBirth = req.DateOfBirth,
            Gender = req.Gender,
            Mobile = req.Mobile?.Trim(),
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
            IsCurrent = true
        });

        if (!string.IsNullOrWhiteSpace(req.GuardianName) && !string.IsNullOrWhiteSpace(req.GuardianPhone))
        {
            var guardian = new Guardian
            {
                FullName = req.GuardianName.Trim(),
                Phone = req.GuardianPhone.Trim(),
                Relation = "Parent"
            };
            _db.Guardians.Add(guardian);
            await _db.SaveChangesAsync();
            _db.StudentGuardians.Add(new StudentGuardian { StudentId = student.Id, GuardianId = guardian.Id, IsPrimary = true });
        }

        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetById), new { id = student.Id }, student);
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
}
