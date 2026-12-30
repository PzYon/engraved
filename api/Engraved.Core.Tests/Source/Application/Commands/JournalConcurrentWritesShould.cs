using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Engraved.Core.Application;
using Engraved.Core.Application.Commands;
using Engraved.Core.Application.Commands.Entries.Delete;
using Engraved.Core.Application.Commands.Entries.Move;
using Engraved.Core.Application.Commands.Entries.Upsert.Counter;
using Engraved.Core.Application.Commands.Journals.AddSchedule;
using Engraved.Core.Application.Commands.Journals.EditPermissions;
using Engraved.Core.Application.Permissions;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Schedules;
using Engraved.Core.Domain.Users;
using Engraved.Core.Tests.Application.Queries.Files;
using Engraved.TestUtils;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using NUnit.Framework;

namespace Engraved.Core.Tests.Application.Commands;

// Commands that change a single aspect of a journal must not undo what somebody else changed after
// they have loaded the journal.
public class JournalConcurrentWritesShould
{
  private const string JournalId = "60703c3b0000000000000001";
  private const string TargetJournalId = "60703c3b0000000000000002";
  private const string EntryId = "60703c3b0000000000000003";
  private const string NewName = "Renamed";

  private readonly Lazy<IUser> _currentUser = new(() =>
    new User { Id = TestIds.UserId, Name = "me" }
  );

  private FakeDateService _dateService = null!;
  private InterleavingMongoRepository _repo = null!;

  [SetUp]
  public async Task SetUp()
  {
    _repo = await Util.CreateInterleavingMongoRepository();
    _dateService = new FakeDateService(DateTime.UtcNow.AddDays(-10));

    await _repo.UpsertUser(_currentUser.Value);
    await _repo.UpsertUser(
      new User { Id = TestIds.OtherUserId, Name = "other" }
    );

    foreach (var journalId in new[] { JournalId, TargetJournalId })
    {
      await _repo.UpsertJournal(
        new CounterJournal
        {
          Id = journalId,
          Name = "Original",
          UserId = TestIds.UserId,
        }
      );
      _repo.AfterNextLoadOf(journalId, () => ChangeJournal(journalId));
    }

    await _repo.UpsertEntry(
      new CounterEntry { Id = EntryId, ParentId = JournalId }
    );
  }

  [Test]
  public async Task KeepOtherChanges_When_UpsertingEntry()
  {
    await new UpsertCounterEntryCommandExecutor(
      _repo,
      _repo,
      _dateService,
      TestFileAcceptor.Create()
    ).Execute(new UpsertCounterEntryCommand { JournalId = JournalId });

    AssertIsChangedAndBumped(await GetJournal(JournalId));
  }

  [Test]
  public async Task KeepOtherChanges_When_DeletingEntry()
  {
    await new DeleteEntryCommandExecutor(
      _repo,
      _repo,
      new FakeFileStore(),
      _dateService,
      new DeletedEntriesRecorder(
        _repo,
        _currentUser,
        _dateService,
        NullLogger<DeletedEntriesRecorder>.Instance
      )
    ).Execute(new DeleteEntryCommand { Id = EntryId });

    AssertIsChangedAndBumped(await GetJournal(JournalId));
  }

  [Test]
  public async Task KeepOtherChanges_Of_BothJournals_When_MovingEntry()
  {
    await new MoveEntryCommandExecutor(_repo, _repo, _dateService).Execute(
      new MoveEntryCommand
      {
        EntryId = EntryId,
        TargetJournalId = TargetJournalId,
      }
    );

    AssertIsChangedAndBumped(await GetJournal(JournalId));
    AssertIsChangedAndBumped(await GetJournal(TargetJournalId));
  }

  [Test]
  public async Task KeepOtherChanges_When_SettingAndRemovingSchedule()
  {
    DateTime nextOccurrence = _dateService.UtcNow.AddDays(1);

    await SetSchedule(nextOccurrence);

    IJournal journal = await GetJournal(JournalId);
    AssertIsChanged(journal);
    journal
      .Schedules[TestIds.UserId]
      .NextOccurrence.Should()
      .BeCloseTo(nextOccurrence, TimeSpan.FromMilliseconds(1));
    journal.Schedules[TestIds.UserId].OnClickUrl.Should().Be("https://url");
    journal
      .Schedules[TestIds.UserId]
      .Recurrence!.DateString.Should()
      .Be("daily");

    await Rename(JournalId, "Original");
    _repo.AfterNextLoadOf(JournalId, () => ChangeJournal(JournalId));

    await SetSchedule(null);

    journal = await GetJournal(JournalId);
    AssertIsChanged(journal);
    journal.Schedules.Should().NotContainKey(TestIds.UserId);
  }

  [Test]
  public async Task KeepOtherChanges_When_EditingPermissions()
  {
    _repo.AfterNextLoadOf(JournalId, () => Rename(JournalId, NewName));

    await new EditJournalPermissionsCommandExecutor(
      _repo,
      _currentUser,
      new PermissionsEnsurer(_repo)
    ).Execute(
      new EditJournalPermissionsCommand
      {
        JournalId = JournalId,
        Permissions = new Dictionary<string, PermissionKind>
        {
          { "other", PermissionKind.Read },
        },
      }
    );

    IJournal journal = await GetJournal(JournalId);
    journal.Name.Should().Be(NewName);
    journal
      .Permissions[TestIds.OtherUserId]
      .Kind.Should()
      .Be(PermissionKind.Read);
  }

  private async Task SetSchedule(DateTime? nextOccurrence)
  {
    await new AddScheduleToJournalCommandExecutor(_repo, _currentUser).Execute(
      new AddScheduleToJournalCommand
      {
        JournalId = JournalId,
        NextOccurrence = nextOccurrence,
        OnClickUrl = "https://url",
        Recurrence = new Recurrence { DateString = "daily" },
      }
    );
  }

  private async Task ChangeJournal(string journalId)
  {
    IJournal journal = await GetJournal(journalId);
    journal.Name = NewName;
    journal.Permissions[TestIds.OtherUserId] = new PermissionDefinition
    {
      Kind = PermissionKind.Write,
    };
    journal.Schedules[TestIds.OtherUserId] = new Schedule
    {
      NextOccurrence = _dateService.UtcNow,
    };
    await _repo.UpsertJournal(journal);
  }

  private async Task Rename(string journalId, string name)
  {
    IJournal journal = await GetJournal(journalId);
    journal.Name = name;
    await _repo.UpsertJournal(journal);
  }

  private async Task<IJournal> GetJournal(string journalId)
  {
    return (await _repo.GetJournal(journalId))!;
  }

  private static void AssertIsChanged(IJournal journal)
  {
    journal.Name.Should().Be(NewName);
    journal
      .Permissions[TestIds.OtherUserId]
      .Kind.Should()
      .Be(PermissionKind.Write);
    journal.Schedules.Should().ContainKey(TestIds.OtherUserId);
  }

  private void AssertIsChangedAndBumped(IJournal journal)
  {
    AssertIsChanged(journal);
    journal
      .EditedOn.Should()
      .BeCloseTo(_dateService.UtcNow, TimeSpan.FromMilliseconds(100));
  }
}
