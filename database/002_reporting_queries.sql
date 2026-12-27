-- SchoolERP Reporting Queries (include TenantId filter in every Dapper/SQL query)

-- 1. Fee Collection Summary by Mode for a Tenant
-- Parameters: @TenantId INT, @FromDate DATETIME2, @ToDate DATETIME2
/*
SELECT
    CASE r.PaymentMode
        WHEN 1 THEN 'Cash'
        WHEN 2 THEN 'Card'
        WHEN 3 THEN 'NetBanking'
        WHEN 4 THEN 'UPI'
        WHEN 5 THEN 'Cheque'
    END AS PaymentMode,
    COUNT(*) AS ReceiptCount,
    SUM(r.TotalAmount) AS TotalCollected
FROM fee.Receipt r
WHERE r.TenantId = @TenantId
  AND r.IsDeleted = 0
  AND r.IsCancelled = 0
  AND r.ReceiptDate >= @FromDate
  AND r.ReceiptDate < @ToDate
GROUP BY r.PaymentMode;
*/

-- 2. Student Fee Dues Report
-- Parameters: @TenantId INT
/*
SELECT
    s.AdmissionNo,
    CONCAT(s.FirstName, ' ', ISNULL(s.LastName, '')) AS StudentName,
    SUM(d.Amount - d.ConcessionAmount) AS NetDemand,
    SUM(d.PaidAmount) AS TotalPaid,
    SUM(d.Amount - d.ConcessionAmount - d.PaidAmount) AS BalanceDue
FROM fee.StudentDemand d
JOIN sis.Student s ON s.Id = d.StudentId AND s.TenantId = d.TenantId
WHERE d.TenantId = @TenantId
  AND d.IsDeleted = 0
  AND d.Status NOT IN (4, 5) -- Exclude Waived/Cancelled
GROUP BY s.AdmissionNo, s.FirstName, s.LastName
HAVING SUM(d.Amount - d.ConcessionAmount - d.PaidAmount) > 0
ORDER BY BalanceDue DESC;
*/
