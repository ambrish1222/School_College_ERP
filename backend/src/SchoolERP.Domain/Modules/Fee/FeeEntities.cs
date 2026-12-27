using SchoolERP.Domain.Common;

namespace SchoolERP.Domain.Modules.Fee;

public enum DemandStatus : byte
{
    Pending = 1,
    Partial = 2,
    Paid = 3,
    Waived = 4,
    Cancelled = 5
}

public enum PaymentMode : byte
{
    Cash = 1,
    Card = 2,
    NetBanking = 3,
    Upi = 4,
    Cheque = 5
}

public class FeeHead : BaseEntity
{
    public string Name { get; set; } = string.Empty; // Tuition, Transport, Exam, Lab
    public string Code { get; set; } = string.Empty;
    public bool IsRecurring { get; set; } = true;
    public bool IsActive { get; set; } = true;
}

public class FeeStructure : BaseEntity
{
    public int CampusId { get; set; }
    public int AcademicYearId { get; set; }
    public long ProgramId { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;

    public ICollection<FeeStructureLine> Lines { get; set; } = new List<FeeStructureLine>();
}

public class FeeStructureLine : BaseEntity
{
    public long FeeStructureId { get; set; }
    public long FeeHeadId { get; set; }
    public string? TermLabel { get; set; } // e.g., Q1, Term 1, Annual
    public decimal Amount { get; set; }
    public DateOnly DueDate { get; set; }

    public FeeStructure? FeeStructure { get; set; }
    public FeeHead? FeeHead { get; set; }
}

public class StudentDemand : BaseEntity
{
    public long StudentId { get; set; }
    public int AcademicYearId { get; set; }
    public long FeeHeadId { get; set; }
    public string? TermLabel { get; set; }
    public decimal Amount { get; set; }
    public decimal ConcessionAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal BalanceAmount => Amount - ConcessionAmount - PaidAmount;
    public DateOnly DueDate { get; set; }
    public DemandStatus Status { get; set; } = DemandStatus.Pending;
}

public class Concession : BaseEntity
{
    public long StudentId { get; set; }
    public long StudentDemandId { get; set; }
    public decimal Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // Pending, Approved, Rejected
    public long? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAt { get; set; }
}

public class Receipt : BaseEntity
{
    public int CampusId { get; set; }
    public long StudentId { get; set; }
    public string ReceiptNo { get; set; } = string.Empty;
    public DateTime ReceiptDate { get; set; } = DateTime.UtcNow;
    public PaymentMode PaymentMode { get; set; } = PaymentMode.Cash;
    public string? ReferenceNo { get; set; }
    public decimal TotalAmount { get; set; }
    public string? Remarks { get; set; }
    public bool IsCancelled { get; set; }
    public string? CancelReason { get; set; }
    public DateTime? CancelledAt { get; set; }

    public ICollection<ReceiptLine> Lines { get; set; } = new List<ReceiptLine>();
}

public class ReceiptLine : BaseEntity
{
    public long ReceiptId { get; set; }
    public long StudentDemandId { get; set; }
    public long FeeHeadId { get; set; }
    public decimal Amount { get; set; }

    public Receipt? Receipt { get; set; }
}
