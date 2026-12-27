using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Communication;

namespace SchoolERP.Api.Controllers.v1.Communication;

public record CreateCircularRequest(int? CampusId, string Title, string Body, string Audience, long? ProgramId, long? SectionId);

[ApiController]
[Route("api/v1/communication")]
public class CommunicationController : ControllerBase
{
    private readonly IAppDbContext _db;

    public CommunicationController(IAppDbContext db) => _db = db;

    [HttpGet("circulars")]
    [HasPermission(Permissions.CommunicationView)]
    public async Task<IActionResult> GetCirculars() =>
        Ok(await _db.Circulars.OrderByDescending(c => c.PublishedAt).Take(100).ToListAsync());

    [HttpPost("circulars")]
    [HasPermission(Permissions.CommunicationSend)]
    public async Task<IActionResult> CreateCircular([FromBody] CreateCircularRequest req)
    {
        var circular = new Circular
        {
            CampusId = req.CampusId,
            Title = req.Title.Trim(),
            Body = req.Body.Trim(),
            Audience = string.IsNullOrWhiteSpace(req.Audience) ? "All" : req.Audience,
            ProgramId = req.ProgramId,
            SectionId = req.SectionId,
            PublishedAt = DateTime.UtcNow,
            IsPublished = true
        };
        _db.Circulars.Add(circular);
        await _db.SaveChangesAsync();
        return Ok(circular);
    }

    [HttpGet("logs")]
    [HasPermission(Permissions.CommunicationView)]
    public async Task<IActionResult> GetLogs() =>
        Ok(await _db.MessageLogs.OrderByDescending(m => m.SentAt).Take(100).ToListAsync());
}
