using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Engraved.Core.Application.Permissions;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Schedules;
using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo.Repositories;
using Engraved.TestUtils;
using FluentAssertions;
using NUnit.Framework;

namespace Engraved.Persistence.Mongo.Tests;

public class UserRestrictedMongoRepository_Permissions_Should
{
  private const string CurrentUserName = "me";

  private const string OtherUserName = "other";
  private string _otherUserId = null!;
  private UnrestrictedMongoRepository _repository = null!;
  private TestUserRestrictedMongoRepository _userRestrictedRepository = null!;

  [SetUp]
  public async Task Setup()
  {
    _repository = await Util.CreateMongoRepository();
    UpsertResult upsertResult = await _repository.UpsertUser(
      new User { Name = CurrentUserName }
    );
    _otherUserId = (
      await _repository.UpsertUser(new User { Name = OtherUserName })
    ).EntityId;
    _userRestrictedRepository = await Util.CreateUserRestrictedMongoRepository(
      CurrentUserName,
      upsertResult.EntityId,
      true
    );
  }

  [Test]
  public async Task GetAllJournals_Return_OnlyMy()
  {
    await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Name = "my-journal" }
    );
    await _repository.UpsertJournal(
      new CounterJournal { Name = "thy-journal", UserId = _otherUserId }
    );

    var allJournals = await _userRestrictedRepository.GetAllJournals();

    allJournals.Length.Should().Be(1);
    allJournals.First().Name.Should().Be("my-journal");
  }

  [Test]
  public async Task GetAllJournals_Return_OnlyMy_WhenOtherOtherUserHasPermissions()
  {
    await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Name = "my-journal" }
    );

    UpsertResult otherJournal = await _repository.UpsertJournal(
      new CounterJournal { Name = "thy-journal", UserId = _otherUserId }
    );

    await GivePermissions(
      otherJournal.EntityId,
      OtherUserName + "_another_one",
      PermissionKind.Write
    );

    var allJournals = await _userRestrictedRepository.GetAllJournals();

    allJournals.Length.Should().Be(1);
  }

  [Test]
  public async Task GetAllJournals_Return_MyAndThy_WhenIMoreThanEnoughHavePermissions()
  {
    await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Name = "my-journal" }
    );

    UpsertResult otherJournal = await _repository.UpsertJournal(
      new CounterJournal { Name = "thy-journal", UserId = _otherUserId }
    );

    await GiveMePermissions(otherJournal.EntityId, PermissionKind.Write);

    var allJournals = await _userRestrictedRepository.GetAllJournals();

    allJournals.Length.Should().Be(2);
  }

  [Test]
  public async Task GetEntriesForJournal_Return_MyAndThy_WhenIHavePermissions()
  {
    await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Name = "my-journal" }
    );

    UpsertResult otherJournal = await _repository.UpsertJournal(
      new CounterJournal { Name = "thy-journal", UserId = _otherUserId }
    );

    await GiveMePermissions(otherJournal.EntityId, PermissionKind.Read);

    var allJournals = await _userRestrictedRepository.GetAllJournals();

    allJournals.Length.Should().Be(2);
  }

  [Test]
  public async Task GetEntriesForJournal_Return_OnlyMy_WhenOtherOtherUserHasPermissions()
  {
    await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Name = "my-journal" }
    );

    UpsertResult otherJournal = await _repository.UpsertJournal(
      new CounterJournal { Name = "thy-journal", UserId = _otherUserId }
    );

    await GivePermissions(
      otherJournal.EntityId,
      OtherUserName + "_another_one",
      PermissionKind.Write
    );

    await _repository.UpsertEntry(
      new CounterEntry { ParentId = otherJournal.EntityId }
    );

    var allEntries = await _userRestrictedRepository.GetEntriesForJournal(
      otherJournal.EntityId
    );

    allEntries.Should().BeEmpty();
  }

  [Test]
  public async Task GetAllEntries_Return_MyAndThy_WhenIHavePermissions()
  {
    await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Name = "my-journal" }
    );

    UpsertResult otherJournal = await _repository.UpsertJournal(
      new CounterJournal { Name = "thy-journal", UserId = _otherUserId }
    );

    await GiveMePermissions(otherJournal.EntityId, PermissionKind.Read);

    await _repository.UpsertEntry(
      new CounterEntry { ParentId = otherJournal.EntityId }
    );

    var allEntries = await _userRestrictedRepository.GetEntriesForJournal(
      otherJournal.EntityId
    );

    allEntries.Length.Should().Be(1);
  }

  [Test]
  public async Task UpsertEntry_Update_NotPossible_WithNoPermissionsAtAll()
  {
    var journalId = await CreateJournalForOtherUser();

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await UpsertOtherEntryAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertEntry_Update_NotPossible_WithOnlyReadPermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Read);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await UpsertOtherEntryAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertEntry_Update_NotPossible_WithNonePermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.None);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await UpsertOtherEntryAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertEntry_Update_Possible_WithWritePermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Write);

    await UpsertOtherEntryAsMe(journalId);
  }

  [Test]
  public async Task UpsertEntry_Update_Possible_WithWritePermissions_WhenEntryIsOwnedByOtherUser()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Write);
    var entryId = await AddEntryForOtherUser(journalId);

    // What the upsert command executor does: load the stored entry, apply the command to it, write
    // it back. The entry therefore still carries the other user's UserId.
    IEntry entry = (await _userRestrictedRepository.GetEntry(entryId))!;
    entry.Notes = "edited by me";

    await _userRestrictedRepository.UpsertEntry(entry);

    IEntry stored = (await _repository.GetEntry(entryId))!;
    stored.Notes.Should().Be("edited by me");
    stored.UserId.Should().Be(_otherUserId);
  }

  [Test]
  public async Task UpsertEntry_Move_NotPossible_WithoutWritePermissionsOnSourceJournal()
  {
    var otherJournalId = await CreateJournalForOtherUser();
    var entryId = await AddEntryForOtherUser(otherJournalId);

    UpsertResult myJournal = await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Name = "my-journal" }
    );

    IEntry entry = (await _userRestrictedRepository.GetEntry(entryId))!;
    entry.ParentId = myJournal.EntityId;

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await _userRestrictedRepository.UpsertEntry(entry);
    });
  }

  [Test]
  public async Task UpsertJournal_Update_NotPossible_WithNoPermissionsAtAll()
  {
    var journalId = await CreateJournalForOtherUser();

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await UpsertJournalAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertJournal_Update_NotPossible_WithReadPermissions()
  {
    var journalId = await CreateJournalForOtherUser();

    await GiveMePermissions(journalId, PermissionKind.Read);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await UpsertJournalAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertJournal_Update_NotPossible_WithNonePermissions()
  {
    var journalId = await CreateJournalForOtherUser();

    await GiveMePermissions(journalId, PermissionKind.None);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await UpsertJournalAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertJournal_Update_Possible_WithWritePermissions()
  {
    var journalId = await CreateJournalForOtherUser();

    await GiveMePermissions(journalId, PermissionKind.Write);

    await UpsertJournalAsMe(journalId);
  }

  [Test]
  public async Task UpsertEntry_Add_NotPossible_WithNoPermissionsAtAll()
  {
    var journalId = await CreateJournalForOtherUser();

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await AddEntryAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertEntry_Add_NotPossible_WithReadPermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Read);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await AddEntryAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertEntry_Add_NotPossible_WithNonePermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.None);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await AddEntryAsMe(journalId);
    });
  }

  [Test]
  public async Task UpsertEntry_Add_Possible_WithWritePermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Write);

    await AddEntryAsMe(journalId);
  }

  [Test]
  public void UpsertEntry_WithoutParentJournal_IsRejected_FailClosed()
  {
    // The write guard is fail-closed: an entry with no parent journal id has no journal to authorize
    // against, so the write is rejected rather than silently allowed (which would create an orphan
    // entry). Pins the intentional behavior of EnsureUserHasPermission for a missing journal id.
    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await _userRestrictedRepository.UpsertEntry(new CounterEntry());
    });
  }

  [Test]
  public async Task DeleteEntry_NotPossible_WithNoPermissionsAtAll()
  {
    var journalId = await CreateJournalForOtherUser();
    var entryId = await AddEntryForOtherUser(journalId);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await _userRestrictedRepository.DeleteEntry(entryId);
    });

    (await _repository.GetEntry(entryId)).Should().NotBeNull();
  }

  [Test]
  public async Task DeleteEntry_NotPossible_WithOnlyReadPermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Read);
    var entryId = await AddEntryForOtherUser(journalId);

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await _userRestrictedRepository.DeleteEntry(entryId);
    });

    (await _repository.GetEntry(entryId)).Should().NotBeNull();
  }

  [Test]
  public async Task DeleteEntry_Possible_WithWritePermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Write);
    var entryId = await AddEntryForOtherUser(journalId);

    await _userRestrictedRepository.DeleteEntry(entryId);

    (await _repository.GetEntry(entryId)).Should().BeNull();
  }

  // Modifying journal permissions is no longer a repository operation: the use case (including its
  // write-permission check) lives in EditJournalPermissionsCommandExecutor and is pinned by
  // EditJournalPermissionsCommandExecutorShould.

  [Test]
  public async Task GetEntry_IsUnscoped_ReturnsEntry_EvenWithoutJournalPermission()
  {
    // GetEntry is intentionally an unscoped primitive: it does NOT enforce read permission on the
    // parent journal. Read enforcement for the client-facing single-entry endpoint lives in
    // GetEntryQueryExecutor (which re-checks via the scoped GetJournal), while write paths enforce
    // at upsert/delete time. This test pins that contract so moving scoping into the repository
    // becomes a conscious, test-breaking decision rather than an accidental behavioral change.
    var journalId = await CreateJournalForOtherUser();
    var entryId = await AddEntryForOtherUser(journalId);

    IEntry? entry = await _userRestrictedRepository.GetEntry(entryId);

    entry.Should().NotBeNull();
  }

  [Test]
  public async Task SearchEntries_IsUnscoped_TrustsCallerProvidedJournalIds()
  {
    // SearchEntries does not enforce journal read-permission; it trusts the journalIds passed by the
    // caller. SearchEntriesQueryExecutor is responsible for passing only the current user's
    // accessible journals (obtained via the scoped GetAllJournals). Pinned here so the "unsecured"
    // contract is explicit rather than accidental.
    var journalId = await CreateJournalForOtherUser();
    await AddEntryForOtherUser(journalId);

    var entries = await _userRestrictedRepository.SearchEntries(
      null,
      null,
      null,
      [journalId]
    );

    entries.Should().HaveCount(1);
  }

  [Test]
  public async Task SearchEntries_ReturnsNothing_WhenJournalIdsAreEmpty()
  {
    var journalId = await CreateJournalForOtherUser();
    await AddEntryForOtherUser(journalId);

    var entries = await _userRestrictedRepository.SearchEntries(
      null,
      null,
      null,
      []
    );

    entries.Should().BeEmpty();
  }

  private async Task<string> AddEntryForOtherUser(string journalId)
  {
    UpsertResult result = await _repository.UpsertEntry(
      new CounterEntry { ParentId = journalId, UserId = _otherUserId }
    );

    return result.EntityId;
  }

  private async Task UpsertJournalAsMe(string journalId)
  {
    await _userRestrictedRepository.UpsertJournal(
      new CounterJournal { Id = journalId }
    );
  }

  private async Task<string> CreateJournalForOtherUser()
  {
    UpsertResult upsertResult = await _repository.UpsertJournal(
      new CounterJournal { Name = "thy-journal", UserId = _otherUserId }
    );

    return upsertResult.EntityId;
  }

  private async Task AddEntryAsMe(string journalId)
  {
    await _userRestrictedRepository.UpsertEntry(
      new CounterEntry { ParentId = journalId }
    );
  }

  private async Task UpsertOtherEntryAsMe(string journalId)
  {
    UpsertResult result = await _repository.UpsertEntry(
      new CounterEntry
      {
        ParentId = journalId,
        UserId = _otherUserId,
        Notes = "foo",
      }
    );

    const string newNotesValues = "bar";

    await _userRestrictedRepository.UpsertEntry(
      new CounterEntry
      {
        Id = result.EntityId,
        ParentId = journalId,
        Notes = newNotesValues,
      }
    );

    IEntry entry = (await _repository.GetEntry(result.EntityId))!;
    newNotesValues.Should().Be(entry.Notes);
  }

  private async Task GiveMePermissions(string journalId, PermissionKind kind)
  {
    await GivePermissions(journalId, CurrentUserName, kind);
  }

  // grants directly through the unrestricted repository (the same steps
  // EditJournalPermissionsCommandExecutor performs for the client-facing use case)
  private async Task GivePermissions(
    string journalId,
    string userName,
    PermissionKind kind
  )
  {
    IJournal journal = (await _repository.GetJournal(journalId))!;

    var permissionsEnsurer = new PermissionsEnsurer(_repository);
    await permissionsEnsurer.EnsurePermissions(
      journal,
      new Dictionary<string, PermissionKind> { { userName, kind } }
    );

    await _repository.UpsertJournal(journal);
  }

  [Test]
  public async Task GetEntriesForAccessibleJournal_IsUnscoped_TrustsCallerProvidedJournal()
  {
    var journalId = await CreateJournalForOtherUser();
    await _repository.UpsertEntry(new CounterEntry { ParentId = journalId });
    IJournal journal = (await _repository.GetJournal(journalId))!;

    var entries =
      await _userRestrictedRepository.GetEntriesForAccessibleJournal(journal);

    entries.Length.Should().Be(1);
  }

  [Test]
  public async Task UpsertJournal_Update_NotPossible_WhenGrantingMyselfPermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    IJournal journal = (await _repository.GetJournal(journalId))!;
    var myId = _userRestrictedRepository.CurrentUser.Value.Id!;

    journal.UserId = myId;
    journal.Permissions[myId] = new PermissionDefinition
    {
      Kind = PermissionKind.Write,
    };

    Assert.ThrowsAsync<NotAllowedOperationException>(async () =>
    {
      await _userRestrictedRepository.UpsertJournal(journal);
    });
  }

  [TestCase(PermissionKind.None)]
  [TestCase(PermissionKind.Read)]
  public async Task UpdateJournalFields_NotPossible_WithoutWritePermissions(
    PermissionKind kind
  )
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, kind);
    IJournal before = (await _repository.GetJournal(journalId))!;

    foreach (Func<Task> update in GetJournalFieldUpdates(journalId))
    {
      await update.Should().ThrowAsync<NotAllowedOperationException>();
    }

    (await _repository.GetJournal(journalId))
      .Should()
      .BeEquivalentTo(before, o => o.PreferringRuntimeMemberTypes());
  }

  [Test]
  public async Task UpdateJournalFields_Possible_WithWritePermissions()
  {
    var journalId = await CreateJournalForOtherUser();
    await GiveMePermissions(journalId, PermissionKind.Write);

    foreach (Func<Task> update in GetJournalFieldUpdates(journalId))
    {
      await update();
    }

    IJournal journal = (await _repository.GetJournal(journalId))!;
    journal.EditedOn.Should().NotBeNull();
    journal.Schedules.Should().ContainKey(_otherUserId);
    journal.Permissions.Should().BeEmpty();
    journal.UserId.Should().Be(_otherUserId);
  }

  [Test]
  public async Task UpdateJournalFields_NotPossible_WhenJournalDoesNotExist()
  {
    const string journalId = "60703c3b0000000000000001";

    foreach (Func<Task> update in GetJournalFieldUpdates(journalId))
    {
      await update.Should().ThrowAsync<NotAllowedOperationException>();
    }

    (await _repository.GetJournal(journalId)).Should().BeNull();
  }

  // the permissions come last, as that takes away the ones of the current user
  private Func<Task>[] GetJournalFieldUpdates(string journalId)
  {
    return
    [
      () =>
        _userRestrictedRepository.UpdateJournalEditedOn(
          journalId,
          DateTime.UtcNow
        ),
      () =>
        _userRestrictedRepository.UpdateJournalSchedule(
          journalId,
          _otherUserId,
          new Schedule { NextOccurrence = DateTime.UtcNow }
        ),
      () =>
        _userRestrictedRepository.UpdateJournalPermissions(
          journalId,
          new UserPermissions()
        ),
    ];
  }
}
