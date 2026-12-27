using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Core;

namespace SchoolERP.Api.Controllers.v1.Core;

public record CreateTenantRequest(
    string Name,
    string Code,
    InstitutionType InstitutionType,
    string? Email,
    string? Phone,
    string? City,
    string? State,
    string SubscriptionPlan,
    string AdminFullName,
    string AdminEmail,
    string AdminPassword);

[ApiController]
[Route("api/v1/super-admin/tenants")]
[HasPermission(Permissions.SuperAdminTenantsManage)]
public class TenantsController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly IPasswordHasher _hasher;

    public TenantsController(IAppDbContext db, IPasswordHasher hasher)
    {
        _db = db;
        _hasher = hasher;
    }

    [HttpGet]
    public async Task<IActionResult> List()
    {
        var items = await _db.Tenants
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new
            {
                t.Id,
                t.Name,
                t.Code,
                InstitutionType = t.InstitutionType.ToString(),
                t.Email,
                t.Phone,
                t.City,
                t.State,
                t.SubscriptionPlan,
                t.SubscriptionStartDate,
                t.SubscriptionEndDate,
                t.IsActive,
                t.CreatedAt
            })
            .ToListAsync();
        return Ok(items);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateTenantRequest req)
    {
        var code = req.Code.Trim().ToUpperInvariant();
        if (await _db.Tenants.AnyAsync(t => t.Code == code))
        {
            return Conflict(new ProblemDetails { Title = $"Tenant code '{code}' already exists." });
        }

        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == req.AdminEmail.Trim().ToLower()))
        {
            return Conflict(new ProblemDetails { Title = "Admin email is already registered." });
        }

        var tenant = new Tenant
        {
            Name = req.Name.Trim(),
            Code = code,
            InstitutionType = req.InstitutionType,
            Email = req.Email?.Trim(),
            Phone = req.Phone?.Trim(),
            City = req.City?.Trim(),
            State = req.State?.Trim(),
            SubscriptionPlan = string.IsNullOrWhiteSpace(req.SubscriptionPlan) ? "Basic" : req.SubscriptionPlan,
            SubscriptionStartDate = DateTime.UtcNow,
            SubscriptionEndDate = DateTime.UtcNow.AddYears(1),
            IsActive = true
        };
        _db.Tenants.Add(tenant);
        await _db.SaveChangesAsync();

        // Provision default Main Campus, Academic Year, Number Sequences & Admin User
        var campus = new Campus { TenantId = tenant.Id, Name = "Main Campus", Code = "MAIN" };
        _db.Campuses.Add(campus);

        _db.AcademicYears.Add(new AcademicYear
        {
            TenantId = tenant.Id,
            Name = $"{DateTime.UtcNow.Year}-{(DateTime.UtcNow.Year + 1) % 100:D2}",
            StartDate = new DateOnly(DateTime.UtcNow.Year, 4, 1),
            EndDate = new DateOnly(DateTime.UtcNow.Year + 1, 3, 31),
            IsCurrent = true
        });

        _db.NumberSequences.AddRange(
            new NumberSequence { TenantId = tenant.Id, Key = "ENQUIRY", Prefix = "ENQ-", NextNumber = 1, Padding = 4 },
            new NumberSequence { TenantId = tenant.Id, Key = "APPLICATION", Prefix = "APP-", NextNumber = 1, Padding = 4 },
            new NumberSequence { TenantId = tenant.Id, Key = "ADMISSION", Prefix = "ADM-", NextNumber = 1, Padding = 4 },
            new NumberSequence { TenantId = tenant.Id, Key = "RECEIPT", Prefix = "RCP-", NextNumber = 1, Padding = 4 }
        );

        var adminRole = await _db.Roles.FirstAsync(r => r.Name == "InstitutionAdmin" && r.TenantId == null);
        var adminUser = new User
        {
            TenantId = tenant.Id,
            Email = req.AdminEmail.Trim().ToLowerInvariant(),
            FullName = req.AdminFullName.Trim(),
            RoleName = "InstitutionAdmin",
            PasswordHash = _hasher.Hash(req.AdminPassword),
            IsActive = true
        };
        _db.Users.Add(adminUser);
        await _db.SaveChangesAsync();

        _db.UserRoles.Add(new UserRole { UserId = adminUser.Id, RoleId = adminRole.Id });
        _db.UserCampuses.Add(new UserCampus { UserId = adminUser.Id, CampusId = campus.Id });
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(List), new { id = tenant.Id }, tenant);
    }

    [HttpPatch("{id:int}/toggle-status")]
    public async Task<IActionResult> ToggleStatus(int id)
    {
        var tenant = await _db.Tenants.FirstOrDefaultAsync(t => t.Id == id);
        if (tenant is null) return NotFound();
        tenant.IsActive = !tenant.IsActive;
        tenant.ModifiedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return Ok(new { tenant.Id, tenant.IsActive });
    }
}
