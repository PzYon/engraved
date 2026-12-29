using System;
using System.Linq;
using System.Threading.Tasks;
using Engraved.Core.Application;
using Engraved.Core.Application.Commands;
using Engraved.Core.Application.Commands.Journals.Delete;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Files;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Users;
using Engraved.Core.Tests.Application.Queries.Files;
using Engraved.TestUtils;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using NUnit.Framework;

namespace Engraved.Core.Tests.Application.Commands.Journals.Delete;

public class DeleteJournalCommandExecutorShould
{
  private const string JournalId = "60703c3b0000000000000001";
  private const string UserId = "60703c3b0000000000000002";

  private FakeFileStore _fileStore = null!;
  private TestMongoRepository _repo = null!;

  [SetUp]
  public async Task SetUp()
  {
    _repo = await Util.CreateMongoRepository();
    _fileStore = new FakeFileStore();
  }

  [Test]
  public async Task DeleteJournal_And_ReturnAffectedUsers()
  {
    // given
    await _repo.UpsertJournal(
      new CounterJournal
      {
        Id = JournalId,
        Permissions = new UserPermissions
        {
          {
            UserId,
            new PermissionDefinition { Kind = PermissionKind.Write }
          },
        },
      }
    );

    // when
    CommandResult result = await CreateExecutor()
      .Execute(new DeleteJournalCommand { JournalId = JournalId });

    // then
    (await _repo.GetJournal(JournalId)).Should().BeNull();

    result.EntityId.Should().Be(JournalId);
    result.AffectedUserIds.Should().Contain(UserId);
  }

  [Test]
  public async Task DeleteJournal_And_ItsEntries()
  {
    // the "a journal's entries die with it" cascade is owned by this executor (the repository
    // deletes only the journal document itself)
    await _repo.UpsertJournal(new CounterJournal { Id = JournalId });
    await _repo.UpsertEntry(new CounterEntry { ParentId = JournalId });
    await _repo.UpsertEntry(new CounterEntry { ParentId = JournalId });

    await CreateExecutor()
      .Execute(new DeleteJournalCommand { JournalId = JournalId });

    (await _repo.GetJournal(JournalId)).Should().BeNull();
    (await _repo.SearchEntries(null, journalIds: [JournalId]))
      .Should()
      .BeEmpty();
  }

  // DeleteEntriesForJournal is a bulk delete that never loads the entries, so the file ids have to
  // be collected before it runs - otherwise every file in the journal is stranded in the store.
  [Test]
  public async Task DeleteTheFiles_Of_AllItsEntries()
  {
    await _repo.UpsertJournal(new ScrapsJournal { Id = JournalId });

    await _repo.UpsertEntry(
      new ScrapsEntry
      {
        ParentId = JournalId,
        Title = "first",
        Files =
        [
          new FileRef
          {
            Id = "file-one",
            FileName = "a.png",
            ContentType = "image/png",
          },
        ],
      }
    );
    await _repo.UpsertEntry(
      new ScrapsEntry
      {
        ParentId = JournalId,
        Title = "second",
        Files =
        [
          new FileRef
          {
            Id = "file-two",
            FileName = "b.pdf",
            ContentType = "application/pdf",
          },
        ],
      }
    );

    await CreateExecutor()
      .Execute(new DeleteJournalCommand { JournalId = JournalId });

    _fileStore.DeletedFileIds.Should().BeEquivalentTo("file-one", "file-two");
  }

  [Test]
  public async Task ReturnEmptyResult_When_JournalDoesNotExist()
  {
    // when
    CommandResult result = await CreateExecutor()
      .Execute(
        new DeleteJournalCommand { JournalId = "60703c3b0000000000000999" }
      );

    // then
    result.EntityId.Should().BeNull();
    result.AffectedUserIds.Should().BeEmpty();
  }

  [Test]
  public async Task Record_The15MostRecentlyEditedEntries_Of_ScrapsJournal()
  {
    await SeedDeletingUser();
    await _repo.UpsertJournal(
      new ScrapsJournal { Id = JournalId, Name = "Scraps" }
    );

    foreach (var day in Enumerable.Range(1, 20))
    {
      await _repo.UpsertEntry(
        new ScrapsEntry
        {
          ParentId = JournalId,
          Title = $"{day}",
          EditedOn = new DateTime(2024, 1, day, 0, 0, 0, DateTimeKind.Utc),
          // the other way round, to make sure that this is not what counts
          DateTime = new DateTime(2024, 1, 21 - day, 0, 0, 0, DateTimeKind.Utc),
        }
      );
    }

    await CreateExecutor()
      .Execute(new DeleteJournalCommand { JournalId = JournalId });

    var deletedEntries = await _repo.GetDeletedEntries(UserId);
    deletedEntries
      .Select(d => ((ScrapsEntry)d.Entry).Title)
      .Should()
      .Equal(Enumerable.Range(6, 15).OrderDescending().Select(day => $"{day}"));
    deletedEntries.Should().OnlyContain(d => d.JournalName == "Scraps");
  }

  [Test]
  public async Task Record_TheEntriesOfTheLatestDays_Of_LogBook()
  {
    await SeedDeletingUser();
    await _repo.UpsertJournal(new LogBookJournal { Id = JournalId });

    foreach (var day in Enumerable.Range(1, 16))
    {
      await _repo.UpsertEntry(
        new LogBookEntry
        {
          ParentId = JournalId,
          Title = $"{day}",
          DateTime = new DateTime(2024, 1, day, 0, 0, 0, DateTimeKind.Utc),
          EditedOn = new DateTime(2024, 1, 17 - day, 0, 0, 0, DateTimeKind.Utc),
        }
      );
    }

    await CreateExecutor()
      .Execute(new DeleteJournalCommand { JournalId = JournalId });

    (await _repo.GetDeletedEntries(UserId))
      .Select(d => ((LogBookEntry)d.Entry).Title)
      .Should()
      .Equal(Enumerable.Range(2, 15).OrderDescending().Select(day => $"{day}"));
  }

  [Test]
  public async Task NotRecord_EntriesOfOtherJournalTypes()
  {
    await SeedDeletingUser();
    await _repo.UpsertJournal(new CounterJournal { Id = JournalId });
    await _repo.UpsertEntry(new CounterEntry { ParentId = JournalId });

    await CreateExecutor()
      .Execute(new DeleteJournalCommand { JournalId = JournalId });

    (await _repo.GetDeletedEntries(UserId)).Should().BeEmpty();
  }

  private Task SeedDeletingUser()
  {
    return _repo.UpsertUser(new User { Id = UserId, Name = "me" });
  }

  private DeleteJournalCommandExecutor CreateExecutor()
  {
    return new DeleteJournalCommandExecutor(
      _repo,
      _repo,
      _fileStore,
      new DeletedEntriesRecorder(
        _repo,
        new Lazy<IUser>(() => new User { Id = UserId }),
        new FakeDateService(),
        NullLogger<DeletedEntriesRecorder>.Instance
      )
    );
  }
}
