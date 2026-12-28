using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Core;

namespace SchoolERP.Api.Controllers.v1.Core;

public record CreateUserRequest(string Email, string FullName, string? Phone, string Password, long RoleId);
public record UpdateRolePermissionsRequest(List<long> PermissionIds);

[ApiController]
[Route("api/v1/core")]
public class UsersAndRolesController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly ITenantContext _tenant;
    private readonly IPasswordHasher _hasher;

    public UsersAndRolesController(IAppDbContext db, ITenantContext tenant, IPasswordHasher hasher)
    {
        _db = db;
        _tenant = tenant;
        _hasher = hasher;
    }

    [HttpGet("users")]
    [HasPermission(Permissions.UsersView)]
    public async Task<IActionResult> GetUsers()
    {
        var query = _db.Users.AsQueryable();
        if (!_tenant.IsSuperAdmin || _tenant.TenantId.HasValue)
        {
            query = query.Where(u => u.TenantId == _tenant.TenantId);
        }

        var users = await query
            .OrderBy(u => u.FullName)
            .Select(u => new { u.Id, u.Email, u.FullName, u.Phone, u.RoleName, u.IsActive, u.LastLoginAt, u.CreatedAt })
            .ToListAsync();
        return Ok(users);
    }

    [HttpPost("users")]
    [HasPermission(Permissions.UsersManage)]
    public async Task<IActionResult> CreateUser([FromBody] CreateUserRequest req)
    {
        if (!_tenant.TenantId.HasValue && !_tenant.IsSuperAdmin)
        {
            return BadRequest(new ProblemDetails { Title = "Tenant context is required." });
        }

        var email = req.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == email))
        {
            return Conflict(new ProblemDetails { Title = "Email already exists." });
        }

        var role = await _db.Roles.FirstOrDefaultAsync(r => r.Id == req.RoleId);
        if (role is null) return BadRequest(new ProblemDetails { Title = "Invalid role." });

        if (!_tenant.IsSuperAdmin && string.Equals(role.Name, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new ProblemDetails { Title = "Only SuperAdmin can create another SuperAdmin user." });
        }

        var isTargetSuperAdmin = string.Equals(role.Name, "SuperAdmin", StringComparison.OrdinalIgnoreCase);

        var user = new User
        {
            TenantId = isTargetSuperAdmin ? null : _tenant.TenantId,
            Email = email,
            FullName = req.FullName.Trim(),
            Phone = req.Phone?.Trim(),
            RoleName = role.Name,
            PasswordHash = _hasher.Hash(req.Password),
            IsActive = true
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        _db.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id });
        await _db.SaveChangesAsync();

        return Ok(new { user.Id, user.Email, user.FullName, user.RoleName, user.IsActive });
    }

    [HttpGet("roles")]
    [HasPermission(Permissions.UsersView)]
    public async Task<IActionResult> GetRoles()
    {
        var query = _db.Roles
            .Where(r => r.TenantId == null || r.TenantId == _tenant.TenantId);

        if (!_tenant.IsSuperAdmin)
        {
            query = query.Where(r => r.Name != "SuperAdmin");
        }

        var roles = await query
            .Select(r => new
            {
                r.Id,
                r.Name,
                r.Description,
                r.IsSystemRole,
                PermissionIds = r.RolePermissions.Select(rp => rp.PermissionId).ToList()
            })
            .ToListAsync();
        return Ok(roles);
    }

    [HttpGet("permissions")]
    [HasPermission(Permissions.RolesManage)]
    public async Task<IActionResult> GetPermissions()
    {
        var query = _db.Permissions.AsQueryable();
        if (!_tenant.IsSuperAdmin)
        {
            query = query.Where(p => p.Code != Permissions.SuperAdminTenantsManage);
        }

        var perms = await query.OrderBy(p => p.Module).ThenBy(p => p.Code).ToListAsync();
        return Ok(perms);
    }

    [HttpPut("roles/{roleId:long}/permissions")]
    [HasPermission(Permissions.RolesManage)]
    public async Task<IActionResult> UpdateRolePermissions(long roleId, [FromBody] UpdateRolePermissionsRequest req)
    {
        var role = await _db.Roles.Include(r => r.RolePermissions).FirstOrDefaultAsync(r => r.Id == roleId);
        if (role is null) return NotFound();

        var isTargetSuperAdmin = string.Equals(role.Name, "SuperAdmin", StringComparison.OrdinalIgnoreCase);

        if (!_tenant.IsSuperAdmin && isTargetSuperAdmin)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new ProblemDetails { Title = "Only SuperAdmin can modify SuperAdmin role permissions." });
        }

        var distinctIds = req.PermissionIds.Distinct().ToList();
        if (!isTargetSuperAdmin)
        {
            var superAdminPermId = await _db.Permissions
                .Where(p => p.Code == Permissions.SuperAdminTenantsManage)
                .Select(p => p.Id)
                .FirstOrDefaultAsync();

            if (superAdminPermId > 0 && distinctIds.Contains(superAdminPermId))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new ProblemDetails { Title = "SuperAdmin.Tenants.Manage permission can only be assigned to the SuperAdmin role." });
            }
        }

        _db.RolePermissions.RemoveRange(role.RolePermissions);
        foreach (var pid in distinctIds)
        {
            _db.RolePermissions.Add(new RolePermission { RoleId = roleId, PermissionId = pid });
        }
        await _db.SaveChangesAsync();
        return Ok(new { roleId, count = distinctIds.Count });
    }
}
