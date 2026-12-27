namespace SchoolERP.Domain.Modules.Core;

public class User
{
    public long Id { get; set; }
    public int? TenantId { get; set; } // Null for Platform SuperAdmin
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string PasswordHash { get; set; } = string.Empty;
    public string RoleName { get; set; } = "Staff"; // Primary role label for fast JWT/UI display
    public bool IsActive { get; set; } = true;
    public DateTime? LastLoginAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
    public ICollection<UserCampus> UserCampuses { get; set; } = new List<UserCampus>();
}

public class Role
{
    public long Id { get; set; }
    public int? TenantId { get; set; } // Null for system roles
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsSystemRole { get; set; }

    public ICollection<RolePermission> RolePermissions { get; set; } = new List<RolePermission>();
}

public class Permission
{
    public long Id { get; set; }
    public string Code { get; set; } = string.Empty; // e.g., Fees.Receipt.Create
    public string Module { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
}

public class RolePermission
{
    public long RoleId { get; set; }
    public long PermissionId { get; set; }

    public Role? Role { get; set; }
    public Permission? Permission { get; set; }
}

public class UserRole
{
    public long UserId { get; set; }
    public long RoleId { get; set; }

    public User? User { get; set; }
    public Role? Role { get; set; }
}

public class UserCampus
{
    public long UserId { get; set; }
    public int CampusId { get; set; }

    public User? User { get; set; }
    public Campus? Campus { get; set; }
}

public class RefreshToken
{
    public long Id { get; set; }
    public long UserId { get; set; }
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? RevokedAt { get; set; }
    public string? ReplacedByToken { get; set; }

    public User? User { get; set; }
}

public class AuditLog
{
    public long Id { get; set; }
    public int? TenantId { get; set; }
    public long? UserId { get; set; }
    public string? UserEmail { get; set; }
    public string Method { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;
    public int StatusCode { get; set; }
    public string? Details { get; set; }
    public string? IpAddress { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
