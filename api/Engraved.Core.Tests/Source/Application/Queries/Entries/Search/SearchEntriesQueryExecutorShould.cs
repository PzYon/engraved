using System;
using System.Linq;
using System.Threading.Tasks;
using Engraved.Core.Application;
using Engraved.Core.Application.Queries.Entries.Search;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Users;
using Engraved.TestUtils;
using FluentAssertions;
using NUnit.Framework;

namespace Engraved.Core.Tests.Application.Queries.Entries.Search;

public class SearchEntriesQueryExecutorShould
{
  private const string UserId = TestIds.UserId;
  private FakeDateService _dateService = null!;
  private TestUserRestrictedMongoRepository _repo = null!;

  [SetUp]
  public async Task SetUp()
  {
    _repo = await Util.CreateUserRestrictedMongoRepository(
      UserId,
      UserId,
      false
    );
    await _repo.UpsertUser(new User { Id = UserId, Name = UserId });

    _dateService = new FakeDateService(DateTime.UtcNow.AddDays(-10));
  }

  [Test]
  public async Task Return_NewestEntriesAndTheirJournal()
  {
    const string journal1Id = "60703c3b0000000000000011";
    const string journal2Id = "60703c3b0000000000000012";
    const string journal3Id = "60703c3b0000000000000013";

    await _repo.UpsertJournal(
      new CounterJournal { Id = journal1Id, UserId = UserId }
    );
    await _repo.UpsertEntry(
      new CounterEntry { ParentId = journal1Id, DateTime = _dateService.UtcNow }
    );
    _dateService.SetNext(2);

    await _repo.UpsertJournal(
      new GaugeJournal { Id = journal2Id, UserId = UserId }
    );
    await _repo.UpsertEntry(
      new GaugeEntry { ParentId = journal2Id, DateTime = _dateService.UtcNow }
    );
    _dateService.SetNext(1);

    await _repo.UpsertJournal(
      new TimerJournal { Id = journal3Id, UserId = UserId }
    );
    await _repo.UpsertEntry(
      new TimerEntry { ParentId = journal3Id, DateTime = _dateService.UtcNow }
    );

    TestUserRestrictedMongoRepository queryExecutorRepo =
      await Util.CreateUserRestrictedMongoRepository(UserId, UserId, true);

    var queryExecutor = new SearchEntriesQueryExecutor(
      queryExecutorRepo,
      queryExecutorRepo,
      queryExecutorRepo.CurrentUser
    );
    SearchEntriesQueryResult result = await queryExecutor.Execute(
      new SearchEntriesQuery { Limit = 2 }
    );

    result.Journals.Length.Should().Be(2);
    result.Entries.Any(m => m.ParentId == journal1Id).Should().BeFalse();
    result.Journals.Any(m => m.Id == journal1Id).Should().BeFalse();
  }

  [Test]
  public async Task Return_Nothing_ForUserWithoutJournals()
  {
    const string otherUserId = TestIds.OtherUserId;
    const string otherJournalId = "60703c3b0000000000000021";

    TestUserRestrictedMongoRepository otherUserRepo =
      await Util.CreateUserRestrictedMongoRepository(
        otherUserId,
        otherUserId,
        true
      );
    await otherUserRepo.UpsertUser(
      new User { Id = otherUserId, Name = otherUserId }
    );
    await otherUserRepo.UpsertJournal(
      new CounterJournal { Id = otherJournalId, UserId = otherUserId }
    );
    await otherUserRepo.UpsertEntry(
      new CounterEntry
      {
        ParentId = otherJournalId,
        DateTime = _dateService.UtcNow,
      }
    );

    var queryExecutor = new SearchEntriesQueryExecutor(
      _repo,
      _repo,
      _repo.CurrentUser
    );
    SearchEntriesQueryResult result = await queryExecutor.Execute(
      new SearchEntriesQuery()
    );

    result.Entries.Should().BeEmpty();
    result.Journals.Should().BeEmpty();
  }
}
