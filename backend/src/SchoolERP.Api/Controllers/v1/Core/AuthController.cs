using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Models;
using SchoolERP.Domain.Modules.Core;

namespace SchoolERP.Api.Controllers.v1.Core;

public record LoginRequest(string Email, string Password);
public record RefreshRequest(string RefreshToken);
public record LogoutRequest(string RefreshToken);
public record ForgotPasswordRequest(string Email);

public record AuthUserDto(
    long Id,
    string Email,
    string FullName,
    string Role,
    int? TenantId,
    string? TenantName,
    string? InstitutionType,
    string? SubscriptionPlan,
    IReadOnlyList<string> Permissions);

public record AuthResponse(
    string AccessToken,
    string RefreshToken,
    DateTime ExpiresAt,
    AuthUserDto User);

[ApiController]
[Route("api/v1/auth")]
public class AuthController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly IPasswordHasher _hasher;
    private readonly IJwtTokenGenerator _jwt;
    private readonly JwtSettings _jwtSettings;

    public AuthController(
        IAppDbContext db,
        IPasswordHasher hasher,
        IJwtTokenGenerator jwt,
        IOptions<JwtSettings> jwtSettings)
    {
        _db = db;
        _hasher = hasher;
        _jwt = jwt;
        _jwtSettings = jwtSettings.Value;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrWhiteSpace(req.Password))
        {
            return BadRequest(new ProblemDetails { Title = "Email and password are required." });
        }

        var email = req.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email);
        if (user is null || !user.IsActive || !_hasher.Verify(req.Password, user.PasswordHash))
        {
            return Unauthorized(new ProblemDetails { Title = "Invalid email or password, or account is disabled." });
        }

        user.LastLoginAt = DateTime.UtcNow;
        var permissions = await LoadPermissionsAsync(user.Id, user.RoleName);
        var (accessToken, expiresAt) = _jwt.GenerateAccessToken(user, permissions);
        var refreshTokenValue = _jwt.GenerateRefreshToken();

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            Token = refreshTokenValue,
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenDays > 0 ? _jwtSettings.RefreshTokenDays : 7)
        });
        await _db.SaveChangesAsync();

        var tenant = user.TenantId.HasValue
            ? await _db.Tenants.FirstOrDefaultAsync(t => t.Id == user.TenantId.Value)
            : null;

        return Ok(new AuthResponse(
            accessToken,
            refreshTokenValue,
            expiresAt,
            new AuthUserDto(
                user.Id,
                user.Email,
                user.FullName,
                user.RoleName,
                user.TenantId,
                tenant?.Name,
                tenant?.InstitutionType.ToString(),
                tenant?.SubscriptionPlan,
                permissions)));
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Refresh([FromBody] RefreshRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.RefreshToken))
        {
            return BadRequest(new ProblemDetails { Title = "Refresh token is required." });
        }

        var existing = await _db.RefreshTokens.FirstOrDefaultAsync(rt => rt.Token == req.RefreshToken);
        if (existing is null || existing.RevokedAt != null || existing.ExpiresAt <= DateTime.UtcNow)
        {
            return Unauthorized(new ProblemDetails { Title = "Invalid or expired refresh token." });
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == existing.UserId);
        if (user is null || !user.IsActive)
        {
            return Unauthorized(new ProblemDetails { Title = "User account is inactive." });
        }

        // Rotate refresh token
        var newRefreshValue = _jwt.GenerateRefreshToken();
        existing.RevokedAt = DateTime.UtcNow;
        existing.ReplacedByToken = newRefreshValue;

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            Token = newRefreshValue,
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenDays > 0 ? _jwtSettings.RefreshTokenDays : 7)
        });

        var permissions = await LoadPermissionsAsync(user.Id, user.RoleName);
        var (accessToken, expiresAt) = _jwt.GenerateAccessToken(user, permissions);
        await _db.SaveChangesAsync();

        var tenant = user.TenantId.HasValue
            ? await _db.Tenants.FirstOrDefaultAsync(t => t.Id == user.TenantId.Value)
            : null;

        return Ok(new AuthResponse(
            accessToken,
            newRefreshValue,
            expiresAt,
            new AuthUserDto(
                user.Id,
                user.Email,
                user.FullName,
                user.RoleName,
                user.TenantId,
                tenant?.Name,
                tenant?.InstitutionType.ToString(),
                tenant?.SubscriptionPlan,
                permissions)));
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout([FromBody] LogoutRequest req)
    {
        var rt = await _db.RefreshTokens.FirstOrDefaultAsync(x => x.Token == req.RefreshToken);
        if (rt != null && rt.RevokedAt is null)
        {
            rt.RevokedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }
        return Ok(new { message = "Logged out successfully." });
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<AuthUserDto>> Me()
    {
        var idClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!long.TryParse(idClaim, out var userId))
        {
            return Unauthorized();
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user is null) return NotFound();

        var permissions = await LoadPermissionsAsync(user.Id, user.RoleName);
        var tenant = user.TenantId.HasValue
            ? await _db.Tenants.FirstOrDefaultAsync(t => t.Id == user.TenantId.Value)
            : null;

        return Ok(new AuthUserDto(
            user.Id,
            user.Email,
            user.FullName,
            user.RoleName,
            user.TenantId,
            tenant?.Name,
            tenant?.InstitutionType.ToString(),
            tenant?.SubscriptionPlan,
            permissions));
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public IActionResult ForgotPassword([FromBody] ForgotPasswordRequest req)
    {
        // Always return generic success to avoid user enumeration
        return Ok(new { message = "If the email is registered, a password reset link will be sent." });
    }

    private async Task<List<string>> LoadPermissionsAsync(long userId, string roleName)
    {
        if (string.Equals(roleName, "SuperAdmin", StringComparison.OrdinalIgnoreCase))
        {
            return await _db.Permissions.Select(p => p.Code).ToListAsync();
        }

        return await (
            from ur in _db.UserRoles
            join rp in _db.RolePermissions on ur.RoleId equals rp.RoleId
            join p in _db.Permissions on rp.PermissionId equals p.Id
            where ur.UserId == userId
            select p.Code
        ).Distinct().ToListAsync();
    }
}
