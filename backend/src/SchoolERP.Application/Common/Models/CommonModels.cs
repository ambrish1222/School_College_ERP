namespace SchoolERP.Application.Common.Models;

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public class PagedQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public string? Sort { get; set; }
}

public class Result<T>
{
    public bool Succeeded { get; init; }
    public T? Data { get; init; }
    public string? Error { get; init; }
    public int StatusCode { get; init; } = 200;

    public static Result<T> Ok(T data) => new() { Succeeded = true, Data = data, StatusCode = 200 };
    public static Result<T> Created(T data) => new() { Succeeded = true, Data = data, StatusCode = 201 };
    public static Result<T> Fail(string error, int statusCode = 400) => new() { Succeeded = false, Error = error, StatusCode = statusCode };
}

public class JwtSettings
{
    public const string SectionName = "JwtSettings";
    public string SecretKey { get; set; } = "CHANGE_ME_SchoolERP_Dev_Secret_Key_At_Least_32_Chars_Long!";
    public string Issuer { get; set; } = "SchoolERP.Api";
    public string Audience { get; set; } = "SchoolERP.Web";
    public int AccessTokenMinutes { get; set; } = 60;
    public int RefreshTokenDays { get; set; } = 7;
}
