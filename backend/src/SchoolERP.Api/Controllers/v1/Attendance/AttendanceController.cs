using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Attendance;
using SchoolERP.Domain.Modules.Sis;

namespace SchoolERP.Api.Controllers.v1.Attendance;

public record MarkAttendanceEntry(long StudentId, AttendanceStatus Status, string? Remarks);
public record MarkAttendanceRequest(
    int CampusId,
    int AcademicYearId,
    long SectionId,
    long? SubjectId,
    DateOnly Date,
    int? PeriodNo,
    string? EditReason,
    List<MarkAttendanceEntry> Entries);

public record CreateHolidayRequest(int CampusId, DateOnly Date, string Name, string? Description);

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

    [HttpGet("roster")]
    [HasPermission(Permissions.AttendanceView)]
    public async Task<IActionResult> GetRoster(
        [FromQuery] long sectionId,
        [FromQuery] DateOnly date,
        [FromQuery] int periodNo = 0,
        [FromQuery] int? academicYearId = null)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var isFuture = date > today;
        var isSunday = date.DayOfWeek == DayOfWeek.Sunday;
        var holiday = await _db.Holidays.FirstOrDefaultAsync(h => h.Date == date);

        var enrollmentsQuery = _db.Enrollments
            .Include(e => e.Student)
            .Where(e => e.SectionId == sectionId && e.IsCurrent && e.Student != null && e.Student.Status == StudentStatus.Active);

        if (academicYearId.HasValue && academicYearId.Value > 0)
        {
            enrollmentsQuery = enrollmentsQuery.Where(e => e.AcademicYearId == academicYearId.Value);
        }

        var enrolled = await enrollmentsQuery
            .Select(e => new
            {
                e.StudentId,
                AdmissionNo = e.Student!.AdmissionNo,
                FullName = (e.Student.FirstName + " " + (e.Student.LastName ?? "")).Trim(),
                PhotoUrl = e.Student.PhotoUrl,
                e.RollNo
            })
            .ToListAsync();

        var ordered = enrolled
            .OrderBy(x => int.TryParse(x.RollNo, out var r) ? r : int.MaxValue)
            .ThenBy(x => x.RollNo)
            .ThenBy(x => x.FullName)
            .ToList();

        var session = await _db.AttendanceSessions
            .Include(s => s.Entries)
            .FirstOrDefaultAsync(s => s.SectionId == sectionId && s.Date == date && (s.PeriodNo ?? 0) == periodNo);

        var entryMap = session?.Entries.ToDictionary(e => e.StudentId) ?? new Dictionary<long, StudentAttendance>();

        var roster = ordered.Select(s =>
        {
            entryMap.TryGetValue(s.StudentId, out var saved);
            return new
            {
                s.StudentId,
                s.AdmissionNo,
                s.FullName,
                s.PhotoUrl,
                s.RollNo,
                Status = saved != null ? (byte)saved.Status : (byte)AttendanceStatus.Present,
                Remarks = saved?.Remarks ?? string.Empty
            };
        }).ToList();

        return Ok(new
        {
            isSaved = session != null,
            sessionId = session?.Id,
            markedByName = session?.MarkedByName,
            markedOn = session?.MarkedOn,
            isLocked = session?.IsLocked ?? false,
            subjectId = session?.SubjectId,
            isFuture,
            isWeeklyOff = isSunday,
            holiday = holiday != null ? new { holiday.Id, holiday.Name, holiday.Description } : null,
            roster
        });
    }

    [HttpPut("sessions")]
    [HasPermission(Permissions.AttendanceMark)]
    public Task<IActionResult> SaveSession([FromBody] MarkAttendanceRequest req) => UpsertSessionAsync(req);

    [HttpPost("sessions/mark")]
    [HasPermission(Permissions.AttendanceMark)]
    public Task<IActionResult> Mark([FromBody] MarkAttendanceRequest req) => UpsertSessionAsync(req);

    private async Task<IActionResult> UpsertSessionAsync(MarkAttendanceRequest req)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (req.Date > today)
        {
            return BadRequest(new ProblemDetails { Title = "Future date attendance cannot be marked." });
        }

        var periodNo = req.PeriodNo ?? 0;
        var session = await _db.AttendanceSessions
            .Include(s => s.Entries)
            .FirstOrDefaultAsync(s =>
                s.SectionId == req.SectionId &&
                s.Date == req.Date &&
                (s.PeriodNo ?? 0) == periodNo);

        var isUpdate = session != null;
        if (session != null && session.IsLocked)
        {
            return BadRequest(new ProblemDetails { Title = "This attendance session is locked and cannot be edited." });
        }

        if (isUpdate && string.IsNullOrWhiteSpace(req.EditReason))
        {
            // Check if any status actually changed
            var changed = req.Entries.Any(entry =>
            {
                var ex = session!.Entries.FirstOrDefault(e => e.StudentId == entry.StudentId);
                return ex != null && ex.Status != entry.Status;
            });
            if (changed)
            {
                return BadRequest(new ProblemDetails { Title = "Edit reason is required when modifying saved attendance." });
            }
        }

        if (session is null)
        {
            session = new AttendanceSession
            {
                CampusId = req.CampusId,
                AcademicYearId = req.AcademicYearId,
                SectionId = req.SectionId,
                SubjectId = req.SubjectId,
                Date = req.Date,
                PeriodNo = periodNo,
                MarkedByUserId = _tenant.UserId,
                MarkedByName = _tenant.UserEmail ?? "Staff",
                MarkedOn = DateTime.UtcNow
            };
            _db.AttendanceSessions.Add(session);
            await _db.SaveChangesAsync();
        }
        else
        {
            session.SubjectId = req.SubjectId ?? session.SubjectId;
            session.MarkedByUserId = _tenant.UserId;
            session.MarkedByName = _tenant.UserEmail ?? session.MarkedByName ?? "Staff";
            session.MarkedOn = DateTime.UtcNow;
        }

        foreach (var entry in req.Entries)
        {
            var existing = session.Entries.FirstOrDefault(e => e.StudentId == entry.StudentId);
            if (existing != null)
            {
                if (existing.Status != entry.Status)
                {
                    _db.AttendanceAudits.Add(new AttendanceAudit
                    {
                        SessionId = session.Id,
                        StudentId = entry.StudentId,
                        OldStatus = existing.Status.ToString(),
                        NewStatus = entry.Status.ToString(),
                        Reason = req.EditReason?.Trim(),
                        ChangedByUserId = _tenant.UserId,
                        ChangedByName = _tenant.UserEmail,
                        ChangedOn = DateTime.UtcNow
                    });
                }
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

        return Ok(new
        {
            sessionId = session.Id,
            isSaved = true,
            markedByName = session.MarkedByName,
            markedOn = session.MarkedOn,
            total = session.Entries.Count
        });
    }

    [HttpGet("sessions")]
    [HasPermission(Permissions.AttendanceView)]
    public async Task<IActionResult> GetSessions([FromQuery] long? sectionId, [FromQuery] DateOnly? date)
    {
        var q = _db.AttendanceSessions.AsQueryable();
        if (sectionId.HasValue) q = q.Where(s => s.SectionId == sectionId.Value);
        if (date.HasValue) q = q.Where(s => s.Date == date.Value);

        var list = await q
            .OrderByDescending(s => s.Date)
            .ThenByDescending(s => s.Id)
            .Take(100)
            .Select(s => new
            {
                s.Id,
                s.Date,
                s.SectionId,
                PeriodNo = s.PeriodNo ?? 0,
                s.SubjectId,
                s.MarkedByName,
                s.MarkedOn,
                s.IsLocked,
                TotalCount = s.Entries.Count,
                PresentCount = s.Entries.Count(e => e.Status == AttendanceStatus.Present),
                AbsentCount = s.Entries.Count(e => e.Status == AttendanceStatus.Absent),
                LateCount = s.Entries.Count(e => e.Status == AttendanceStatus.Late),
                LeaveCount = s.Entries.Count(e => e.Status == AttendanceStatus.Excused),
                HalfDayCount = s.Entries.Count(e => e.Status == AttendanceStatus.HalfDay)
            })
            .ToListAsync();

        return Ok(list);
    }

    [HttpGet("students/{studentId:long}/calendar")]
    [HasPermission(Permissions.AttendanceView)]
    public async Task<IActionResult> GetStudentCalendar(long studentId, [FromQuery] int year, [FromQuery] int month)
    {
        var start = new DateOnly(year, month, 1);
        var end = start.AddMonths(1).AddDays(-1);

        var items = await _db.StudentAttendances
            .Where(a => a.StudentId == studentId && a.Session != null && a.Session.Date >= start && a.Session.Date <= end)
            .OrderBy(a => a.Session!.Date)
            .Select(a => new
            {
                Date = a.Session!.Date,
                PeriodNo = a.Session.PeriodNo ?? 0,
                Status = a.Status.ToString(),
                StatusCode = (byte)a.Status,
                a.Remarks
            })
            .ToListAsync();

        return Ok(items);
    }

    [HttpGet("holidays")]
    [HasPermission(Permissions.AttendanceView)]
    public async Task<IActionResult> GetHolidays()
    {
        return Ok(await _db.Holidays.OrderBy(h => h.Date).ToListAsync());
    }

    [HttpPost("holidays")]
    [HasPermission(Permissions.AttendanceMark)]
    public async Task<IActionResult> CreateHoliday([FromBody] CreateHolidayRequest req)
    {
        var holiday = new Holiday
        {
            CampusId = req.CampusId,
            Date = req.Date,
            Name = req.Name.Trim(),
            Description = req.Description?.Trim()
        };
        _db.Holidays.Add(holiday);
        await _db.SaveChangesAsync();
        return Ok(holiday);
    }

    [HttpDelete("holidays/{id:long}")]
    [HasPermission(Permissions.AttendanceMark)]
    public async Task<IActionResult> DeleteHoliday(long id)
    {
        var h = await _db.Holidays.FirstOrDefaultAsync(x => x.Id == id);
        if (h is null) return NotFound();
        h.IsDeleted = true;
        await _db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("reports/shortage")]
    [HasPermission(Permissions.AttendanceView)]
    public async Task<IActionResult> ShortageReport(
        [FromQuery] double thresholdPercent = 75,
        [FromQuery] long? programId = null,
        [FromQuery] long? sectionId = null,
        [FromQuery] bool countLeaveAsPresent = false)
    {
        var enrollments = await _db.Enrollments
            .Include(e => e.Student)
            .Where(e => e.IsCurrent && e.Student != null && e.Student.Status == StudentStatus.Active &&
                        (!programId.HasValue || e.ProgramId == programId.Value) &&
                        (!sectionId.HasValue || e.SectionId == sectionId.Value))
            .Select(e => new
            {
                e.StudentId,
                AdmissionNo = e.Student!.AdmissionNo,
                FullName = (e.Student.FirstName + " " + (e.Student.LastName ?? "")).Trim(),
                e.ProgramId,
                e.SectionId,
                e.RollNo
            })
            .ToListAsync();

        var stuIds = enrollments.Select(e => e.StudentId).Distinct().ToList();
        var attRows = await _db.StudentAttendances
            .Where(a => stuIds.Contains(a.StudentId))
            .Select(a => new { a.StudentId, a.Status })
            .ToListAsync();

        var grouped = attRows.GroupBy(a => a.StudentId).ToDictionary(g => g.Key, g => g.ToList());

        var result = enrollments.Select(s =>
        {
            grouped.TryGetValue(s.StudentId, out var rows);
            rows ??= [];
            var total = rows.Count;
            var present = rows.Count(x => x.Status == AttendanceStatus.Present);
            var absent = rows.Count(x => x.Status == AttendanceStatus.Absent);
            var late = rows.Count(x => x.Status == AttendanceStatus.Late);
            var halfDay = rows.Count(x => x.Status == AttendanceStatus.HalfDay);
            var leave = rows.Count(x => x.Status == AttendanceStatus.Excused);

            double effectivePresent = present + late + (halfDay * 0.5) + (countLeaveAsPresent ? leave : 0);
            var effectiveTotal = countLeaveAsPresent ? total : (total - leave);
            var pct = effectiveTotal <= 0 ? 100.0 : Math.Round(effectivePresent * 100.0 / effectiveTotal, 1);

            return new
            {
                s.StudentId,
                s.AdmissionNo,
                s.FullName,
                s.ProgramId,
                s.SectionId,
                s.RollNo,
                Total = total,
                Present = present,
                Absent = absent,
                Late = late,
                HalfDay = halfDay,
                Leave = leave,
                Percentage = pct
            };
        })
        .Where(x => x.Total > 0 && x.Percentage < thresholdPercent)
        .OrderBy(x => x.Percentage)
        .ToList();

        return Ok(result);
    }
}
