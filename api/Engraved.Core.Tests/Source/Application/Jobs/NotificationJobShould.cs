using System.Threading.Tasks;
using Engraved.Core.Application;
using Engraved.Core.Application.Jobs;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Schedules;
using Engraved.TestUtils;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using NUnit.Framework;

namespace Engraved.Core.Tests.Application.Jobs;

public class NotificationJobShould
{
  private const string UserName1 = "jack";
  private const string UserName2 = "jill";

  private FakeDateService _dateService = null!;

  private NotificationJob _job = null!;
  private TestNotificationService _notificationService = null!;
  private TestMongoRepository _repo = null!;

  private EngravedTestContext _testContext1 = null!;
  private EngravedTestContext _testContext2 = null!;

  [SetUp]
  public async Task Setup()
  {
    _dateService = new FakeDateService();
    _repo = await Util.CreateMongoRepository();

    _testContext1 = await EngravedTestContext.CreateForUser(_repo, UserName1);
    _testContext2 = await EngravedTestContext.CreateForUser(_repo, UserName2);

    _notificationService = new TestNotificationService();
    _job = new NotificationJob(
      NullLogger<NotificationJob>.Instance,
      _repo,
      _dateService,
      _notificationService
    );
  }

  [Test]
  public async Task NotProcess_OneJournal_WithNoNextOccurrence()
  {
    await _testContext1.AddJournal();

    NotificationJobResult result = await _job.Execute(false);

    result.NotifiedJournalIdsByUser.Should().BeEmpty();
  }

  [Test]
  public async Task NotProcess_OneJournal_WithUpcomingNextOccurrence()
  {
    await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(1)
    );

    NotificationJobResult result = await _job.Execute(false);

    result.NotifiedJournalIdsByUser.Should().BeEmpty();
  }

  [Test]
  public async Task Process_OneJournal_WithPassedNextOccurrence()
  {
    var journalId = await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(-1)
    );

    NotificationJobResult result = await _job.Execute(false);

    result.NotifiedJournalIdsByUser.Should().HaveCount(1);
    result.NotifiedJournalIdsByUser.Should().ContainKey(UserName1);
    result.NotifiedJournalIdsByUser[UserName1].Should().Contain(journalId);

    IJournal journal = (await _repo.GetJournal(journalId))!;

    journal.Schedules.Should().HaveCount(1);
    journal.Schedules[UserName1].NextOccurrence.Should().NotBeNull();
    journal.Schedules[UserName1].NotifiedOn.Should().NotBeNull();
    journal.Schedules[UserName1].NotificationId.Should().NotBe(null);
  }

  [Test]
  public async Task NotProcess_OneJournal_WithExistingNotifiedOn()
  {
    var journalId = await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(-1)
    );

    IJournal journal = (await _repo.GetJournal(journalId))!;
    journal.Schedules[UserName1].NotifiedOn = _dateService.UtcNow.AddHours(-1);
    await _repo.UpsertJournal(journal);

    NotificationJobResult result = await _job.Execute(false);

    result.NotifiedJournalIdsByUser.Should().BeEmpty();
    result.NotifiedEntryIdsByUser.Should().BeEmpty();
  }

  [Test]
  public async Task Process_Journal_WithUpcomingNextOccurrence_MultipleUsers()
  {
    var journalId1 = await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(-1)
    );
    var journalId2 = await _testContext2.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddMinutes(-2)
    );

    NotificationJobResult result = await _job.Execute(false);

    result.NotifiedJournalIdsByUser.Should().HaveCount(2);
    result.NotifiedJournalIdsByUser.Should().ContainKey(UserName1);
    result.NotifiedJournalIdsByUser[UserName1].Should().Contain(journalId1);
    result.NotifiedJournalIdsByUser.Should().ContainKey(UserName2);
    result.NotifiedJournalIdsByUser[UserName2].Should().Contain(journalId2);
  }

  [Test]
  public async Task NotProcess_Journal_WithUpcomingNextOccurrence_MultipleUsers()
  {
    var journalId1 = await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(-1)
    );

    IJournal journal = (await _repo.GetJournal(journalId1))!;
    journal.Schedules[UserName2] = new Schedule
    {
      NextOccurrence = _dateService.UtcNow.AddDays(23),
    };
    await _repo.UpsertJournal(journal);

    NotificationJobResult result = await _job.Execute(false);

    result.NotifiedJournalIdsByUser.Should().HaveCount(1);
    result.NotifiedJournalIdsByUser.Should().ContainKey(UserName1);
    result.NotifiedJournalIdsByUser[UserName1].Should().Contain(journalId1);
  }

  [Test]
  public async Task Process_OneJournal_WithPassedNextOccurrence_OnlyOnce()
  {
    var journalId = await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(-1)
    );

    NotificationJobResult firstResult = await _job.Execute(false);

    firstResult.NotifiedJournalIdsByUser.Should().HaveCount(1);
    firstResult.NotifiedJournalIdsByUser.Should().ContainKey(UserName1);
    firstResult.NotifiedJournalIdsByUser[UserName1].Should().Contain(journalId);

    NotificationJobResult secondResult = await _job.Execute(false);
    secondResult.NotifiedJournalIdsByUser.Should().BeEmpty();
    secondResult.NotifiedEntryIdsByUser.Should().BeEmpty();
  }

  [Test]
  public async Task Process_OneEntryAndOneJournal_WithPassedNextOccurrence_OnlyOnce()
  {
    var journalId = await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(-1)
    );
    var entryId = await _testContext1.AddEntry(
      journalId,
      _dateService.UtcNow.AddMinutes(-5)
    );

    NotificationJobResult firstResult = await _job.Execute(false);

    firstResult.NotifiedJournalIdsByUser.Should().HaveCount(1);
    firstResult.NotifiedJournalIdsByUser.Should().ContainKey(UserName1);
    firstResult.NotifiedJournalIdsByUser[UserName1].Should().Contain(journalId);

    firstResult.NotifiedEntryIdsByUser.Should().HaveCount(1);
    firstResult.NotifiedEntryIdsByUser.Should().ContainKey(UserName1);
    firstResult.NotifiedEntryIdsByUser[UserName1].Should().Contain(entryId);

    NotificationJobResult secondResult = await _job.Execute(false);
    secondResult.NotifiedJournalIdsByUser.Should().BeEmpty();
    secondResult.NotifiedEntryIdsByUser.Should().BeEmpty();
  }

  [Test]
  public async Task Keep_Changes_Made_To_Journal_WhileSending()
  {
    var journalId = await _testContext1.AddJournal(
      nextOccurrence: _dateService.UtcNow.AddDays(-1)
    );

    _notificationService.WhileSending = async () =>
    {
      IJournal changed = (await _repo.GetJournal(journalId))!;
      changed.Name = "Changed";
      await _repo.UpsertJournal(changed);
    };

    await _job.Execute(false);

    IJournal journal = (await _repo.GetJournal(journalId))!;
    journal.Name.Should().Be("Changed");
    journal.Schedules[UserName1].NotifiedOn.Should().NotBeNull();
    journal.Schedules[UserName1].NotificationId.Should().NotBeNull();
  }

  [Test]
  public async Task Keep_Changes_Made_To_Entry_WhileSending()
  {
    var entryId = await AddDueEntry();

    _notificationService.WhileSending = async () =>
    {
      IEntry changed = (await _repo.GetEntry(entryId))!;
      changed.Notes = "Changed";
      await _repo.UpsertEntry(changed);
    };

    await _job.Execute(false);

    IEntry entry = (await _repo.GetEntry(entryId))!;
    entry.Notes.Should().Be("Changed");
    entry.Schedules[UserName1].NotifiedOn.Should().NotBeNull();
    entry.Schedules[UserName1].NotificationId.Should().NotBeNull();
  }

  [Test]
  public async Task NotMark_Entry_Rescheduled_WhileSending()
  {
    var entryId = await AddDueEntry();

    _notificationService.WhileSending = async () =>
    {
      IEntry changed = (await _repo.GetEntry(entryId))!;
      changed.Schedules[UserName1] = new Schedule
      {
        NextOccurrence = _dateService.UtcNow.AddDays(1),
      };
      await _repo.UpsertEntry(changed);
    };

    await _job.Execute(false);

    IEntry entry = (await _repo.GetEntry(entryId))!;
    entry
      .Schedules[UserName1]
      .NextOccurrence.Should()
      .BeAfter(_dateService.UtcNow);
    entry.Schedules[UserName1].NotifiedOn.Should().BeNull();
  }

  [Test]
  public async Task NotRestore_Schedule_Removed_WhileSending()
  {
    var entryId = await AddDueEntry();

    _notificationService.WhileSending = async () =>
    {
      IEntry changed = (await _repo.GetEntry(entryId))!;
      changed.Schedules.Remove(UserName1);
      await _repo.UpsertEntry(changed);
    };

    await _job.Execute(false);

    (await _repo.GetEntry(entryId))!.Schedules.Should().BeEmpty();
  }

  [Test]
  public async Task NotRestore_Entry_Deleted_WhileSending()
  {
    var entryId = await AddDueEntry();

    _notificationService.WhileSending = () => _repo.DeleteEntry(entryId);

    await _job.Execute(false);

    (await _repo.GetEntry(entryId)).Should().BeNull();
  }

  private async Task<string> AddDueEntry()
  {
    var journalId = await _testContext1.AddJournal();
    return await _testContext1.AddEntry(
      journalId,
      _dateService.UtcNow.AddMinutes(-5)
    );
  }
}
