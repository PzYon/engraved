using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.TestUtils;
using FluentAssertions;
using NUnit.Framework;

namespace Engraved.Core.Tests.Domain.Permissions;

public class JournalAccessPolicyShould
{
  [Test]
  public void GetUserIdsWithAccess_IncludesOwner_And_ExcludesUsersWithoutAccess()
  {
    var journal = new CounterJournal
    {
      UserId = TestIds.UserId,
      Permissions = new UserPermissions
      {
        {
          TestIds.OtherUserId,
          new PermissionDefinition { Kind = PermissionKind.Read }
        },
        {
          TestIds.ThirdUserId,
          new PermissionDefinition { Kind = PermissionKind.None }
        },
      },
    };

    JournalAccessPolicy
      .GetUserIdsWithAccess(journal)
      .Should()
      .BeEquivalentTo(TestIds.UserId, TestIds.OtherUserId);
  }
}
