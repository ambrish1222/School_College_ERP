using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Core;

namespace SchoolERP.Api.Controllers.v1.Core;

public record CreateCampusRequest(string Name, string Code, string? Address, string? Phone);
public record CreateAcademicYearRequest(string Name, DateOnly StartDate, DateOnly EndDate, bool IsCurrent);
public record CreateProgramRequest(int CampusId, string Name, string Code, int SortOrder);
public record CreateSectionRequest(int CampusId, long ProgramId, string Name, int Capacity, string? RoomNo);
public record CreateSubjectRequest(long? ProgramId, string Name, string Code, bool IsElective);

[ApiController]
[Route("api/v1/masters")]
public class MastersController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly ITenantContext _tenant;

    public MastersController(IAppDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    [HttpGet("campuses")]
    [HasPermission(Permissions.MastersView)]
    public async Task<IActionResult> GetCampuses() =>
        Ok(await _db.Campuses.OrderBy(c => c.Name).ToListAsync());

    [HttpPost("campuses")]
    [HasPermission(Permissions.MastersManage)]
    public async Task<IActionResult> CreateCampus([FromBody] CreateCampusRequest req)
    {
        if (!_tenant.TenantId.HasValue) return BadRequest(new ProblemDetails { Title = "Tenant context required." });
        var campus = new Campus
        {
            TenantId = _tenant.TenantId.Value,
            Name = req.Name.Trim(),
            Code = req.Code.Trim().ToUpperInvariant(),
            Address = req.Address,
            Phone = req.Phone
        };
        _db.Campuses.Add(campus);
        await _db.SaveChangesAsync();
        return Ok(campus);
    }

    [HttpGet("academic-years")]
    [HasPermission(Permissions.MastersView)]
    public async Task<IActionResult> GetAcademicYears() =>
        Ok(await _db.AcademicYears.OrderByDescending(a => a.StartDate).ToListAsync());

    [HttpPost("academic-years")]
    [HasPermission(Permissions.MastersManage)]
    public async Task<IActionResult> CreateAcademicYear([FromBody] CreateAcademicYearRequest req)
    {
        if (!_tenant.TenantId.HasValue) return BadRequest(new ProblemDetails { Title = "Tenant context required." });
        if (req.EndDate <= req.StartDate) return BadRequest(new ProblemDetails { Title = "End date must be after start date." });

        if (req.IsCurrent)
        {
            var existing = await _db.AcademicYears.Where(a => a.IsCurrent).ToListAsync();
            foreach (var item in existing) item.IsCurrent = false;
        }

        var ay = new AcademicYear
        {
            TenantId = _tenant.TenantId.Value,
            Name = req.Name.Trim(),
            StartDate = req.StartDate,
            EndDate = req.EndDate,
            IsCurrent = req.IsCurrent
        };
        _db.AcademicYears.Add(ay);
        await _db.SaveChangesAsync();
        return Ok(ay);
    }

    [HttpPost("academic-years/{id:int}/set-current")]
    [HasPermission(Permissions.MastersManage)]
    public async Task<IActionResult> SetCurrentAcademicYear(int id)
    {
        var years = await _db.AcademicYears.ToListAsync();
        var target = years.FirstOrDefault(y => y.Id == id);
        if (target is null) return NotFound();
        foreach (var y in years) y.IsCurrent = y.Id == id;
        await _db.SaveChangesAsync();
        return Ok(target);
    }

    [HttpGet("programs")]
    [HasPermission(Permissions.MastersView)]
    public async Task<IActionResult> GetPrograms() =>
        Ok(await _db.Programs.OrderBy(p => p.SortOrder).ThenBy(p => p.Name).ToListAsync());

    [HttpPost("programs")]
    [HasPermission(Permissions.MastersManage)]
    public async Task<IActionResult> CreateProgram([FromBody] CreateProgramRequest req)
    {
        var prog = new ProgramEntity
        {
            CampusId = req.CampusId,
            Name = req.Name.Trim(),
            Code = req.Code.Trim().ToUpperInvariant(),
            SortOrder = req.SortOrder
        };
        _db.Programs.Add(prog);
        await _db.SaveChangesAsync();
        return Ok(prog);
    }

    [HttpGet("sections")]
    [HasPermission(Permissions.MastersView)]
    public async Task<IActionResult> GetSections([FromQuery] long? programId)
    {
        var q = _db.Sections.AsQueryable();
        if (programId.HasValue) q = q.Where(s => s.ProgramId == programId.Value);
        return Ok(await q.OrderBy(s => s.Name).ToListAsync());
    }

    [HttpPost("sections")]
    [HasPermission(Permissions.MastersManage)]
    public async Task<IActionResult> CreateSection([FromBody] CreateSectionRequest req)
    {
        var sec = new Section
        {
            CampusId = req.CampusId,
            ProgramId = req.ProgramId,
            Name = req.Name.Trim().ToUpperInvariant(),
            Capacity = req.Capacity > 0 ? req.Capacity : 40,
            RoomNo = req.RoomNo
        };
        _db.Sections.Add(sec);
        await _db.SaveChangesAsync();
        return Ok(sec);
    }

    [HttpGet("subjects")]
    [HasPermission(Permissions.MastersView)]
    public async Task<IActionResult> GetSubjects([FromQuery] long? programId)
    {
        var q = _db.Subjects.AsQueryable();
        if (programId.HasValue) q = q.Where(s => s.ProgramId == programId.Value);
        return Ok(await q.OrderBy(s => s.Name).ToListAsync());
    }

    [HttpPost("subjects")]
    [HasPermission(Permissions.MastersManage)]
    public async Task<IActionResult> CreateSubject([FromBody] CreateSubjectRequest req)
    {
        var sub = new Subject
        {
            ProgramId = req.ProgramId,
            Name = req.Name.Trim(),
            Code = req.Code.Trim().ToUpperInvariant(),
            IsElective = req.IsElective
        };
        _db.Subjects.Add(sub);
        await _db.SaveChangesAsync();
        return Ok(sub);
    }
}
