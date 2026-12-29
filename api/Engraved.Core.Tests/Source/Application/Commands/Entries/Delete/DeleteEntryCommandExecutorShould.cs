using System;
using System.Threading.Tasks;
using Engraved.Core.Application;
using Engraved.Core.Application.Commands;
using Engraved.Core.Application.Commands.Entries.Delete;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Files;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Users;
using Engraved.Core.Tests.Application.Queries.Files;
using Engraved.Persistence.Mongo.DocumentTypes.Users;
using Engraved.TestUtils;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using MongoDB.Bson;
using MongoDB.Driver;
using NUnit.Framework;

namespace Engraved.Core.Tests.Application.Commands.Entries.Delete;

public class DeleteEntryCommandExecutorShould
{
  private FakeDateService _dateService = null!;
  private FakeFileStore _fileStore = null!;
  private TestMongoRepository _repo = null!;

  [SetUp]
  public async Task SetUp()
  {
    _repo = await Util.CreateMongoRepository();
    _fileStore = new FakeFileStore();
    _dateService = new FakeDateService(DateTime.UtcNow.AddDays(-10));
  }

  [Test]
  public async Task DeleteEntry_And_BumpJournalEditedOn()
  {
    const string journalId = "60703c3b0000000000000001";
    const string otherUserId = "60703c3b0000000000000002";
    const string entryId = "60703c3b0000000000000003";

    // given
    await _repo.UpsertJournal(
      new CounterJournal
      {
        Id = journalId,
        Permissions = new UserPermissions
        {
          {
            otherUserId,
            new PermissionDefinition { Kind = PermissionKind.Read }
          },
        },
      }
    );
    await _repo.UpsertEntry(
      new CounterEntry
      {
        Id = entryId,
        ParentId = journalId,
        DateTime = _dateService.UtcNow,
      }
    );

    // when
    CommandResult result = await new DeleteEntryCommandExecutor(
      _repo,
      _repo,
      _fileStore,
      _dateService,
      CreateRecorder(_repo)
    ).Execute(new DeleteEntryCommand { Id = entryId });

    // then
    (await _repo.GetEntry(entryId)).Should().BeNull();

    IJournal journal = (await _repo.GetJournal(journalId))!;
    journal
      .EditedOn.Should()
      .BeCloseTo(_dateService.UtcNow, TimeSpan.FromMilliseconds(100));

    result.EntityId.Should().Be(entryId);
    result.AffectedUserIds.Should().Contain(otherUserId);
  }

  // Nothing will ever reference these blobs again, so deleting the entry has to take them with it or
  // they are stored - and paid for - forever.
  [Test]
  public async Task DeleteTheEntrysFiles()
  {
    const string journalId = "60703c3b0000000000000011";
    const string entryId = "60703c3b0000000000000013";

    await _repo.UpsertJournal(new ScrapsJournal { Id = journalId });
    await _repo.UpsertEntry(
      new ScrapsEntry
      {
        Id = entryId,
        ParentId = journalId,
        Title = "with files",
        Files =
        [
          new FileRef
          {
            Id = "file-one",
            FileName = "a.png",
            ContentType = "image/png",
          },
          new FileRef
          {
            Id = "file-two",
            FileName = "b.pdf",
            ContentType = "application/pdf",
          },
        ],
      }
    );

    await new DeleteEntryCommandExecutor(
      _repo,
      _repo,
      _fileStore,
      _dateService,
      CreateRecorder(_repo)
    ).Execute(new DeleteEntryCommand { Id = entryId });

    _fileStore.DeletedFileIds.Should().BeEquivalentTo("file-one", "file-two");
  }

  [Test]
  public async Task ReturnEmptyResult_When_EntryDoesNotExist()
  {
    const string missingEntryId = "60703c3b0000000000000004";

    // when
    CommandResult result = await new DeleteEntryCommandExecutor(
      _repo,
      _repo,
      _fileStore,
      _dateService,
      CreateRecorder(_repo)
    ).Execute(new DeleteEntryCommand { Id = missingEntryId });

    // then
    result.EntityId.Should().BeNull();
    result.AffectedUserIds.Should().BeEmpty();
  }

  [TestCase(JournalType.Scraps)]
  [TestCase(JournalType.LogBook)]
  public async Task RecordTheEntry_ForTheUserDeletingIt(JournalType type)
  {
    IEntry entry = await SeedEntry(type);

    await Delete(entry.Id!);

    DeletedEntry deletedEntry = (await _repo.GetDeletedEntries(TestIds.UserId))
      .Should()
      .ContainSingle()
      .Subject;
    deletedEntry.Entry.Should().BeOfType(entry.GetType());
    deletedEntry.Entry.Id.Should().Be(entry.Id);
    deletedEntry.Entry.Notes.Should().Be("notes");
    deletedEntry.JournalName.Should().Be("My Journal");
    deletedEntry
      .DeletedOn.Should()
      .BeCloseTo(_dateService.UtcNow, TimeSpan.FromMilliseconds(100));

    (await _repo.GetDeletedEntries(TestIds.OtherUserId))
      .Should()
      .BeEmpty("they own the journal, but did not delete the entry");
  }

  [TestCase(JournalType.Counter)]
  [TestCase(JournalType.Gauge)]
  [TestCase(JournalType.Timer)]
  public async Task NotRecordTheEntry_OfOtherJournalTypes(JournalType type)
  {
    IEntry entry = await SeedEntry(type);

    await Delete(entry.Id!);

    (await _repo.GetEntry(entry.Id!)).Should().BeNull();
    (await _repo.GetDeletedEntries(TestIds.UserId)).Should().BeEmpty();
  }

  [Test]
  public async Task NotRecordTheEntry_When_UserIsNotAllowedToDeleteIt()
  {
    IEntry entry = await SeedEntry(JournalType.Scraps, PermissionKind.Read);
    TestUserRestrictedMongoRepository restrictedRepo =
      await Util.CreateUserRestrictedMongoRepository(
        "me",
        TestIds.UserId,
        true
      );

    Func<Task> delete = () =>
      new DeleteEntryCommandExecutor(
        restrictedRepo,
        restrictedRepo,
        _fileStore,
        _dateService,
        CreateRecorder(restrictedRepo)
      ).Execute(new DeleteEntryCommand { Id = entry.Id! });

    await delete.Should().ThrowAsync<NotAllowedOperationException>();
    (await _repo.GetDeletedEntries(TestIds.UserId)).Should().BeEmpty();
  }

  [Test]
  public async Task CompleteTheDeletion_When_RecordingFails()
  {
    IEntry entry = await SeedEntry(JournalType.Scraps);

    // stands in for whatever makes the database refuse the update, e.g. its document size limit
    await _repo.Users.UpdateOneAsync(
      Builders<UserDocument>.Filter.Where(d => d.Name == "me"),
      new BsonDocument(
        "$set",
        new BsonDocument(nameof(UserDocument.DeletedEntries), "not a list")
      )
    );

    CommandResult result = await Delete(entry.Id!);

    result.EntityId.Should().Be(entry.Id);
    (await _repo.GetEntry(entry.Id!)).Should().BeNull();
    _fileStore.DeletedFileIds.Should().Equal("file");
  }

  private async Task<IEntry> SeedEntry(
    JournalType type,
    PermissionKind permission = PermissionKind.Write
  )
  {
    const string journalId = "60703c3b0000000000000021";

    IJournal journal = type switch
    {
      JournalType.Counter => new CounterJournal(),
      JournalType.Gauge => new GaugeJournal(),
      JournalType.Timer => new TimerJournal(),
      JournalType.Scraps => new ScrapsJournal(),
      _ => new LogBookJournal(),
    };
    journal.Id = journalId;
    journal.Name = "My Journal";
    journal.UserId = TestIds.OtherUserId;
    journal.Permissions = new UserPermissions
    {
      {
        TestIds.UserId,
        new PermissionDefinition { Kind = permission }
      },
    };

    IEntry entry = type switch
    {
      JournalType.Counter => new CounterEntry(),
      JournalType.Gauge => new GaugeEntry(),
      JournalType.Timer => new TimerEntry(),
      JournalType.Scraps => new ScrapsEntry { Title = "title" },
      _ => new LogBookEntry { Title = "title" },
    };
    entry.Id = "60703c3b0000000000000023";
    entry.ParentId = journalId;
    entry.Notes = "notes";
    entry.Files =
    [
      new FileRef
      {
        Id = "file",
        FileName = "a.png",
        ContentType = "image/png",
      },
    ];

    await _repo.UpsertUser(new User { Id = TestIds.UserId, Name = "me" });
    await _repo.UpsertUser(
      new User { Id = TestIds.OtherUserId, Name = "owner" }
    );
    await _repo.UpsertJournal(journal);
    await _repo.UpsertEntry(entry);

    return entry;
  }

  private Task<CommandResult> Delete(string entryId)
  {
    return new DeleteEntryCommandExecutor(
      _repo,
      _repo,
      _fileStore,
      _dateService,
      CreateRecorder(_repo)
    ).Execute(new DeleteEntryCommand { Id = entryId });
  }

  private DeletedEntriesRecorder CreateRecorder(IUserRepository userRepository)
  {
    return new DeletedEntriesRecorder(
      userRepository,
      new Lazy<IUser>(() => new User { Id = TestIds.UserId }),
      _dateService,
      NullLogger<DeletedEntriesRecorder>.Instance
    );
  }
}
