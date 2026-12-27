using System.Security.Claims;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Domain.Modules.Core;

namespace SchoolERP.Api.Middleware;

public class AuditLoggingMiddleware
{
    private readonly RequestDelegate _next;

    public AuditLoggingMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context, IAppDbContext db, ITenantContext tenant)
    {
        await _next(context);

        if (HttpMethods.IsPost(context.Request.Method) ||
            HttpMethods.IsPut(context.Request.Method) ||
            HttpMethods.IsPatch(context.Request.Method) ||
            HttpMethods.IsDelete(context.Request.Method))
        {
            try
            {
                if (context.Request.Path.StartsWithSegments("/api/v1"))
                {
                    db.AuditLogs.Add(new AuditLog
                    {
                        TenantId = tenant.TenantId,
                        UserId = tenant.UserId,
                        UserEmail = context.User?.FindFirst(ClaimTypes.Email)?.Value,
                        Method = context.Request.Method,
                        Path = context.Request.Path.Value ?? string.Empty,
                        StatusCode = context.Response.StatusCode,
                        IpAddress = context.Connection.RemoteIpAddress?.ToString(),
                        CreatedAt = DateTime.UtcNow
                    });
                    await db.SaveChangesAsync();
                }
            }
            catch
            {
                // Audit failures must not break the API response
            }
        }
    }
}
