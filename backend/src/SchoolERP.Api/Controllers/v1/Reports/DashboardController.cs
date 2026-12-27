using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Admission;
using SchoolERP.Domain.Modules.Fee;
using SchoolERP.Domain.Modules.Sis;

namespace SchoolERP.Api.Controllers.v1.Reports;

[ApiController]
[Route("api/v1/dashboard")]
public class DashboardController : ControllerBase
{
    private readonly IAppDbContext _db;

    public DashboardController(IAppDbContext db) => _db = db;

    [HttpGet("admin")]
    [HasPermission(Permissions.DashboardView)]
    public async Task<IActionResult> GetAdminDashboard()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var activeStudents = await _db.Students.CountAsync(s => s.Status == StudentStatus.Active);
        var openEnquiries = await _db.Enquiries.CountAsync(e => e.Status != EnquiryStatus.Converted && e.Status != EnquiryStatus.Lost);
        var pendingApps = await _db.Applications.CountAsync(a => a.Status == ApplicationStatus.Submitted || a.Status == ApplicationStatus.Verification);

        var totalCollected = await _db.Receipts
            .Where(r => !r.IsCancelled)
            .SumAsync(r => (decimal?)r.TotalAmount) ?? 0m;

        var totalDemanded = await _db.StudentDemands
            .Where(d => d.Status != DemandStatus.Cancelled)
            .SumAsync(d => (decimal?)(d.Amount - d.ConcessionAmount)) ?? 0m;

        var totalPaidOnDemands = await _db.StudentDemands
            .Where(d => d.Status != DemandStatus.Cancelled)
            .SumAsync(d => (decimal?)d.PaidAmount) ?? 0m;

        var totalDue = Math.Max(0, totalDemanded - totalPaidOnDemands);

        var todayAttendance = await _db.StudentAttendances
            .Where(a => a.Session != null && a.Session.Date == today)
            .GroupBy(a => a.Status)
            .Select(g => new { Status = g.Key.ToString(), Count = g.Count() })
            .ToListAsync();

        var recentReceipts = await _db.Receipts
            .Where(r => !r.IsCancelled)
            .OrderByDescending(r => r.ReceiptDate)
            .Take(5)
            .Select(r => new { r.Id, r.ReceiptNo, r.StudentId, r.TotalAmount, PaymentMode = r.PaymentMode.ToString(), r.ReceiptDate })
            .ToListAsync();

        var recentCirculars = await _db.Circulars
            .OrderByDescending(c => c.PublishedAt)
            .Take(5)
            .Select(c => new { c.Id, c.Title, c.Audience, c.PublishedAt })
            .ToListAsync();

        return Ok(new
        {
            kpis = new
            {
                activeStudents,
                openEnquiries,
                pendingApplications = pendingApps,
                totalFeeCollected = totalCollected,
                totalFeeDue = totalDue
            },
            todayAttendance,
            recentReceipts,
            recentCirculars
        });
    }
}
