using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Timetable;

namespace SchoolERP.Api.Controllers.v1.Timetable;

public record CreatePeriodRequest(int CampusId, int PeriodNo, string Name, TimeOnly StartTime, TimeOnly EndTime, bool IsBreak);
public record CreateTimetableEntryRequest(int CampusId, int AcademicYearId, long SectionId, long SubjectId, long? FacultyUserId, byte DayOfWeek, long PeriodId, string? RoomNo);

[ApiController]
[Route("api/v1/timetable")]
public class TimetableController : ControllerBase
{
    private readonly IAppDbContext _db;

    public TimetableController(IAppDbContext db) => _db = db;

    [HttpGet("periods")]
    [HasPermission(Permissions.TimetableView)]
    public async Task<IActionResult> GetPeriods() =>
        Ok(await _db.Periods.OrderBy(p => p.PeriodNo).ToListAsync());

    [HttpPost("periods")]
    [HasPermission(Permissions.TimetableManage)]
    public async Task<IActionResult> CreatePeriod([FromBody] CreatePeriodRequest req)
    {
        var period = new Period
        {
            CampusId = req.CampusId,
            PeriodNo = req.PeriodNo,
            Name = req.Name.Trim(),
            StartTime = req.StartTime,
            EndTime = req.EndTime,
            IsBreak = req.IsBreak
        };
        _db.Periods.Add(period);
        await _db.SaveChangesAsync();
        return Ok(period);
    }

    [HttpGet]
    [HasPermission(Permissions.TimetableView)]
    public async Task<IActionResult> GetEntries([FromQuery] long? sectionId, [FromQuery] long? facultyUserId)
    {
        var q = _db.TimetableEntries.AsQueryable();
        if (sectionId.HasValue) q = q.Where(t => t.SectionId == sectionId.Value);
        if (facultyUserId.HasValue) q = q.Where(t => t.FacultyUserId == facultyUserId.Value);
        return Ok(await q.OrderBy(t => t.DayOfWeek).ThenBy(t => t.PeriodId).ToListAsync());
    }

    [HttpPost]
    [HasPermission(Permissions.TimetableManage)]
    public async Task<IActionResult> CreateEntry([FromBody] CreateTimetableEntryRequest req)
    {
        // Clash rule: no clash of section, faculty, or room on same day + period
        var sectionClash = await _db.TimetableEntries.AnyAsync(t =>
            t.SectionId == req.SectionId && t.DayOfWeek == req.DayOfWeek && t.PeriodId == req.PeriodId);
        if (sectionClash)
        {
            return Conflict(new ProblemDetails { Title = "Section already has a class scheduled in this period." });
        }

        if (req.FacultyUserId.HasValue)
        {
            var facultyClash = await _db.TimetableEntries.AnyAsync(t =>
                t.FacultyUserId == req.FacultyUserId && t.DayOfWeek == req.DayOfWeek && t.PeriodId == req.PeriodId);
            if (facultyClash)
            {
                return Conflict(new ProblemDetails { Title = "Faculty is already assigned to another class in this period." });
            }
        }

        if (!string.IsNullOrWhiteSpace(req.RoomNo))
        {
            var roomClash = await _db.TimetableEntries.AnyAsync(t =>
                t.RoomNo == req.RoomNo && t.DayOfWeek == req.DayOfWeek && t.PeriodId == req.PeriodId);
            if (roomClash)
            {
                return Conflict(new ProblemDetails { Title = $"Room {req.RoomNo} is already booked in this period." });
            }
        }

        var entry = new TimetableEntry
        {
            CampusId = req.CampusId,
            AcademicYearId = req.AcademicYearId,
            SectionId = req.SectionId,
            SubjectId = req.SubjectId,
            FacultyUserId = req.FacultyUserId,
            DayOfWeek = req.DayOfWeek,
            PeriodId = req.PeriodId,
            RoomNo = req.RoomNo?.Trim()
        };
        _db.TimetableEntries.Add(entry);
        await _db.SaveChangesAsync();
        return Ok(entry);
    }
}
