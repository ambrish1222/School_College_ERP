using SchoolERP.Application.Common.Security;
using SchoolERP.Domain.Modules.Fee;
using SchoolERP.Infrastructure.Identity;
using Xunit;

namespace SchoolERP.UnitTests;

public class CoreDomainTests
{
    [Fact]
    public void PasswordHasher_Should_Hash_And_Verify()
    {
        var hasher = new PasswordHasher();
        var hash = hasher.Hash("Admin@123");

        Assert.NotEqual("Admin@123", hash);
        Assert.True(hasher.Verify("Admin@123", hash));
        Assert.False(hasher.Verify("WrongPassword", hash));
    }

    [Fact]
    public void StudentDemand_BalanceAmount_Should_Account_For_Concession_And_Payments()
    {
        var demand = new StudentDemand
        {
            Amount = 15000m,
            ConcessionAmount = 2000m,
            PaidAmount = 5000m
        };

        Assert.Equal(8000m, demand.BalanceAmount);
    }

    [Fact]
    public void Permissions_Catalog_Should_Have_Unique_Codes()
    {
        var codes = Permissions.All.Select(p => p.Code).ToList();
        Assert.Equal(codes.Count, codes.Distinct().Count());
        Assert.Contains(Permissions.FeesReceiptCreate, codes);
        Assert.Contains(Permissions.SuperAdminTenantsManage, codes);
    }
}
