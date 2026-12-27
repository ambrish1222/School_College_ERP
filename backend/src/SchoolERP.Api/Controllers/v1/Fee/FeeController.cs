using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SchoolERP.Api.Authorization;
using SchoolERP.Application.Common.Interfaces;
using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Core;
using SchoolERP.Domain.Modules.Fee;

namespace SchoolERP.Api.Controllers.v1.Fee;

public record CreateFeeHeadRequest(string Name, string Code, bool IsRecurring);
public record CreateDemandRequest(long StudentId, int AcademicYearId, long FeeHeadId, string? TermLabel, decimal Amount, DateOnly DueDate);
public record CollectReceiptLineRequest(long StudentDemandId, decimal Amount);
public record CollectReceiptRequest(int CampusId, long StudentId, PaymentMode PaymentMode, string? ReferenceNo, string? Remarks, List<CollectReceiptLineRequest> Lines);
public record CancelReceiptRequest(string Reason);

[ApiController]
[Route("api/v1/fee")]
public class FeeController : ControllerBase
{
    private readonly IAppDbContext _db;
    private readonly ITenantContext _tenant;

    public FeeController(IAppDbContext db, ITenantContext tenant)
    {
        _db = db;
        _tenant = tenant;
    }

    [HttpGet("heads")]
    [HasPermission(Permissions.FeesView)]
    public async Task<IActionResult> GetFeeHeads() =>
        Ok(await _db.FeeHeads.OrderBy(h => h.Name).ToListAsync());

    [HttpPost("heads")]
    [HasPermission(Permissions.FeesSetup)]
    public async Task<IActionResult> CreateFeeHead([FromBody] CreateFeeHeadRequest req)
    {
        var head = new FeeHead { Name = req.Name.Trim(), Code = req.Code.Trim().ToUpperInvariant(), IsRecurring = req.IsRecurring };
        _db.FeeHeads.Add(head);
        await _db.SaveChangesAsync();
        return Ok(head);
    }

    [HttpGet("demands")]
    [HasPermission(Permissions.FeesView)]
    public async Task<IActionResult> GetDemands([FromQuery] long? studentId)
    {
        var q = _db.StudentDemands.AsQueryable();
        if (studentId.HasValue) q = q.Where(d => d.StudentId == studentId.Value);

        var items = await q.OrderByDescending(d => d.DueDate)
            .Select(d => new
            {
                d.Id,
                d.StudentId,
                d.AcademicYearId,
                d.FeeHeadId,
                d.TermLabel,
                d.Amount,
                d.ConcessionAmount,
                d.PaidAmount,
                BalanceAmount = d.Amount - d.ConcessionAmount - d.PaidAmount,
                d.DueDate,
                Status = d.Status.ToString()
            })
            .ToListAsync();
        return Ok(items);
    }

    [HttpPost("demands")]
    [HasPermission(Permissions.FeesSetup)]
    public async Task<IActionResult> CreateDemand([FromBody] CreateDemandRequest req)
    {
        if (req.Amount <= 0) return BadRequest(new ProblemDetails { Title = "Amount must be greater than zero." });
        var demand = new StudentDemand
        {
            StudentId = req.StudentId,
            AcademicYearId = req.AcademicYearId,
            FeeHeadId = req.FeeHeadId,
            TermLabel = req.TermLabel,
            Amount = req.Amount,
            DueDate = req.DueDate,
            Status = DemandStatus.Pending
        };
        _db.StudentDemands.Add(demand);
        await _db.SaveChangesAsync();
        return Ok(demand);
    }

    [HttpGet("receipts")]
    [HasPermission(Permissions.FeesView)]
    public async Task<IActionResult> GetReceipts([FromQuery] long? studentId)
    {
        var q = _db.Receipts.Include(r => r.Lines).AsQueryable();
        if (studentId.HasValue) q = q.Where(r => r.StudentId == studentId.Value);
        return Ok(await q.OrderByDescending(r => r.ReceiptDate).ToListAsync());
    }

    /// <summary>
    /// Collect fees and generate a sequential receipt.
    /// Rule: Receipts are immutable (never edited or deleted — only cancelled with reason).
    /// </summary>
    [HttpPost("receipts")]
    [HasPermission(Permissions.FeesReceiptCreate)]
    public async Task<IActionResult> CollectReceipt([FromBody] CollectReceiptRequest req)
    {
        if (req.Lines is null || req.Lines.Count == 0 || req.Lines.Any(l => l.Amount <= 0))
        {
            return BadRequest(new ProblemDetails { Title = "At least one positive receipt line is required." });
        }

        var tenantId = _tenant.TenantId ?? 0;
        var seq = await _db.NumberSequences.FirstOrDefaultAsync(s => s.TenantId == tenantId && s.Key == "RECEIPT");
        if (seq is null)
        {
            seq = new NumberSequence { TenantId = tenantId, Key = "RECEIPT", Prefix = "RCP-26-", NextNumber = 1, Padding = 4 };
            _db.NumberSequences.Add(seq);
        }
        var receiptNo = $"{seq.Prefix}{seq.NextNumber.ToString($"D{seq.Padding}")}";
        seq.NextNumber++;

        var receipt = new Receipt
        {
            CampusId = req.CampusId,
            StudentId = req.StudentId,
            ReceiptNo = receiptNo,
            ReceiptDate = DateTime.UtcNow,
            PaymentMode = req.PaymentMode,
            ReferenceNo = req.ReferenceNo,
            Remarks = req.Remarks,
            TotalAmount = req.Lines.Sum(l => l.Amount)
        };

        foreach (var line in req.Lines)
        {
            var demand = await _db.StudentDemands.FirstOrDefaultAsync(d => d.Id == line.StudentDemandId && d.StudentId == req.StudentId);
            if (demand is null)
            {
                return BadRequest(new ProblemDetails { Title = $"Fee demand {line.StudentDemandId} not found for student." });
            }

            var balance = demand.Amount - demand.ConcessionAmount - demand.PaidAmount;
            if (line.Amount > balance)
            {
                return BadRequest(new ProblemDetails { Title = $"Payment {line.Amount} exceeds remaining balance {balance}." });
            }

            demand.PaidAmount += line.Amount;
            demand.Status = (demand.Amount - demand.ConcessionAmount - demand.PaidAmount) <= 0
                ? DemandStatus.Paid
                : DemandStatus.Partial;

            receipt.Lines.Add(new ReceiptLine
            {
                StudentDemandId = demand.Id,
                FeeHeadId = demand.FeeHeadId,
                Amount = line.Amount
            });
        }

        _db.Receipts.Add(receipt);
        await _db.SaveChangesAsync();
        return Ok(receipt);
    }

    [HttpPost("receipts/{id:long}/cancel")]
    [HasPermission(Permissions.FeesReceiptCancel)]
    public async Task<IActionResult> CancelReceipt(long id, [FromBody] CancelReceiptRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Reason))
        {
            return BadRequest(new ProblemDetails { Title = "Cancellation reason is required." });
        }

        var receipt = await _db.Receipts.Include(r => r.Lines).FirstOrDefaultAsync(r => r.Id == id);
        if (receipt is null) return NotFound();
        if (receipt.IsCancelled) return Conflict(new ProblemDetails { Title = "Receipt is already cancelled." });

        receipt.IsCancelled = true;
        receipt.CancelReason = req.Reason.Trim();
        receipt.CancelledAt = DateTime.UtcNow;

        foreach (var line in receipt.Lines)
        {
            var demand = await _db.StudentDemands.FirstOrDefaultAsync(d => d.Id == line.StudentDemandId);
            if (demand != null)
            {
                demand.PaidAmount = Math.Max(0, demand.PaidAmount - line.Amount);
                demand.Status = demand.PaidAmount == 0 ? DemandStatus.Pending : DemandStatus.Partial;
            }
        }

        await _db.SaveChangesAsync();
        return Ok(receipt);
    }
}
