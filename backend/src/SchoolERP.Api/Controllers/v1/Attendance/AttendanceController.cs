using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Attendance;

namespace SchoolERP.Api.Controllers.v1.Attendance;

public record MarkAttendanceEntry(long StudentId, AttendanceStatus Status, string? Remarks);
public record MarkAttendanceRequest(int CampusId, int AcademicYearId, long SectionId, long? SubjectId, DateOnly Date, int? PeriodNo, List<MarkAttendanceEntry> Entries);

[ApiController]
[Route("api/v1/attendance")]
public class AttendanceController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly ITenantContext _tenant;

    public AttendanceController(IAppDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    [HttpGet("sessions")]
    [HasPermission(Permissions.AttendanceView)]
    public async Task<IActionResult> GetSessions([FromQuery] long? sectionId, [FromQuery] DateOnly? date)
    {
        var q = _db.AttendanceSessions.Include(s => s.Entries).AsQueryable();
        if (sectionId.HasValue) q = q.Where(s => s.SectionId == sectionId.Value);
        if (date.HasValue) q = q.Where(s => s.Date == date.Value);
        return Ok(await q.OrderByDescending(s => s.Date).Take(50).ToListAsync());
    }

    [HttpPost("sessions/mark")]
    [HasPermission(Permissions.AttendanceMark)]
    public async Task<IActionResult> Mark([FromBody] MarkAttendanceRequest req)
    {
        var session = await _db.AttendanceSessions
            .Include(s => s.Entries)
            .FirstOrDefaultAsync(s =>
                s.SectionId == req.SectionId &&
                s.Date == req.Date &&
                s.SubjectId == req.SubjectId &&
                s.PeriodNo == req.PeriodNo);

        if (session is null)
        {
            session = new AttendanceSession
            {
                CampusId = req.CampusId,
                AcademicYearId = req.AcademicYearId,
                SectionId = req.SectionId,
                SubjectId = req.SubjectId,
                Date = req.Date,
                PeriodNo = req.PeriodNo,
                MarkedByUserId = _tenant.UserId
            };
            _db.AttendanceSessions.Add(session);
            await _db.SaveChangesAsync();
        }

        foreach (var entry in req.Entries)
        {
            var existing = session.Entries.FirstOrDefault(e => e.StudentId == entry.StudentId);
            if (existing != null)
            {
                existing.Status = entry.Status;
                existing.Remarks = entry.Remarks;
            }
            else
            {
                session.Entries.Add(new StudentAttendance
                {
                    SessionId = session.Id,
                    StudentId = entry.StudentId,
                    Status = entry.Status,
                    Remarks = entry.Remarks
                });
            }
        }

        await _db.SaveChangesAsync();
        return Ok(session);
    }

    [HttpGet("reports/shortage")]
    [HasPermission(Permissions.AttendanceView)]
    public async Task<IActionResult> ShortageReport([FromQuery] double thresholdPercent = 75)
    {
        var stats = await _db.StudentAttendances
            .GroupBy(a => a.StudentId)
            .Select(g => new
            {
                StudentId = g.Key,
                Total = g.Count(),
                Present = g.Count(x => x.Status == AttendanceStatus.Present || x.Status == AttendanceStatus.Late)
            })
            .ToListAsync();

        var result = stats
            .Select(s => new
            {
                s.StudentId,
                s.Total,
                s.Present,
                Percentage = s.Total == 0 ? 100.0 : Math.Round(s.Present * 100.0 / s.Total, 2)
            })
            .Where(s => s.Percentage < thresholdPercent)
            .OrderBy(s => s.Percentage)
            .ToList();

        return Ok(result);
    }
}
