using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Application.Common.Interfaces;

namespace SchoolERP.Api.Controllers.v1.Core;

[ApiController]
[Route("api/v1/health")]
public class HealthController : ControllerBase
{
    private readonly IAppDbContext _db;

    public HealthController(IAppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> Get()
    {
        var canConnect = true;
        try
        {
            _ = await _db.Tenants.IgnoreQueryFilters().CountAsync();
        }
        catch
        {
            canConnect = false;
        }

        return Ok(new
        {
            status = canConnect ? "Healthy" : "Degraded",
            database = canConnect ? "Connected" : "Unavailable",
            utcTime = DateTime.UtcNow,
            version = "1.0.0"
        });
    }
}
