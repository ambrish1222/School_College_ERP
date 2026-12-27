using System.Security.Claims;
using SchoolERP.Application.Common.Interfaces;

namespace SchoolERP.Api.Services;

/// <summary>
/// Resolves tenant, campus, and user identity strictly from JWT claims
/// (SuperAdmin may override tenant via X-Tenant-Id header, matching LedgerStock pattern).
/// </summary>
public class TenantContext : ITenantContext
{
    private readonly IHttpContextAccessor _httpContextAccessor;
    private int? _overrideTenantId;

    public TenantContext(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public bool IsSuperAdmin =>
        string.Equals(RoleName, "SuperAdmin", StringComparison.OrdinalIgnoreCase);

    public string? RoleName =>
        _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.Role)?.Value;

    public string? UserEmail =>
        _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.Email)?.Value;

    public long? UserId
    {
        get
        {
            var raw = _httpContextAccessor.HttpContext?.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            return long.TryParse(raw, out var id) ? id : null;
        }
    }

    public int? CampusId
    {
        get
        {
            var raw = _httpContextAccessor.HttpContext?.Request.Headers["X-Campus-Id"].FirstOrDefault();
            return int.TryParse(raw, out var id) && id > 0 ? id : null;
        }
    }

    public int? TenantId
    {
        get
        {
            if (_overrideTenantId.HasValue)
            {
                return _overrideTenantId.Value;
            }

            var ctx = _httpContextAccessor.HttpContext;
            if (ctx is null) return null;

            // SuperAdmin may switch into any tenant using X-Tenant-Id header
            if (IsSuperAdmin && ctx.Request.Headers.TryGetValue("X-Tenant-Id", out var headerVal)
                && int.TryParse(headerVal.FirstOrDefault(), out var headerTenantId) && headerTenantId > 0)
            {
                return headerTenantId;
            }

            if (IsSuperAdmin)
            {
                return null;
            }

            // Regular users are strictly locked to their JWT tenantId claim
            var claim = ctx.User?.FindFirst("tenantId")?.Value;
            return int.TryParse(claim, out var tenantId) && tenantId > 0 ? tenantId : null;
        }
    }

    public void SetTenantOverride(int? tenantId)
    {
        _overrideTenantId = tenantId;
    }
}
