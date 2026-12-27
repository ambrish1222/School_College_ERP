using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Communication;

public class Circular : BaseEntity
{
    public int? CampusId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Body { get; set; } = string.Empty;
    public string Audience { get; set; } = "All"; // All, Students, Parents, Staff
    public long? ProgramId { get; set; }
    public long? SectionId { get; set; }
    public DateTime PublishedAt { get; set; } = DateTime.UtcNow;
    public bool IsPublished { get; set; } = true;
}

public class MessageTemplate : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Channel { get; set; } = "Email"; // SMS, Email, WhatsApp, Push
    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;
    public string? DltTemplateId { get; set; }
}

public class MessageLog : BaseEntity
{
    public string Channel { get; set; } = "Email";
    public string Recipient { get; set; } = string.Empty;
    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;
    public string Status { get; set; } = "Queued"; // Queued, Sent, Failed
    public DateTime SentAt { get; set; } = DateTime.UtcNow;
}
