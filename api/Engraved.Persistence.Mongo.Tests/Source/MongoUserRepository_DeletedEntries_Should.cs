using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Files;
using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo.DocumentTypes.Users;
using Engraved.TestUtils;
using FluentAssertions;
using MongoDB.Bson;
using MongoDB.Driver;
using NUnit.Framework;

namespace Engraved.Persistence.Mongo.Tests;

public class MongoUserRepository_DeletedEntries_Should
{
  private const string UserName = "me";
  private const string OtherUserName = "other";

  private TestMongoRepository _repository = null!;
  private string _userId = null!;
  private string _otherUserId = null!;

  [SetUp]
  public async Task Setup()
  {
    _repository = await Util.CreateMongoRepository();
    _userId = (
      await _repository.UpsertUser(new User { Name = UserName })
    ).EntityId;
    _otherUserId = (
      await _repository.UpsertUser(new User { Name = OtherUserName })
    ).EntityId;
  }

  [Test]
  public async Task Return_Nothing_When_NothingWasDeleted()
  {
    (await _repository.GetDeletedEntries(_userId)).Should().BeEmpty();
  }

  [Test]
  public async Task Store_TheWholeEntry()
  {
    var scrap = new ScrapsEntry
    {
      Id = MongoUtil.GenerateNewIdAsString(),
      UserId = _userId,
      ParentId = MongoUtil.GenerateNewIdAsString(),
      Title = "Title",
      Notes = "[]",
      ScrapType = ScrapType.List,
      DateTime = new DateTime(2024, 1, 2, 3, 4, 5, DateTimeKind.Utc),
      EditedOn = new DateTime(2024, 2, 3, 4, 5, 6, DateTimeKind.Utc),
      Files =
      [
        new FileRef
        {
          Id = "file",
          FileName = "a.png",
          ContentType = "image/png",
        },
      ],
      JournalAttributeValues = new Dictionary<string, string[]>
      {
        ["attribute"] = ["value"],
      },
    };
    var logBookEntry = new LogBookEntry
    {
      Id = MongoUtil.GenerateNewIdAsString(),
      ParentId = MongoUtil.GenerateNewIdAsString(),
      Title = "Day",
    };
    var deletedOn = new DateTime(2025, 1, 2, 3, 4, 5, DateTimeKind.Utc);

    await _repository.AddDeletedEntries(
      _userId,
      [
        new DeletedEntry
        {
          Entry = scrap,
          JournalName = "Journal",
          DeletedOn = deletedOn,
        },
        new DeletedEntry { Entry = logBookEntry },
      ]
    );

    var deletedEntries = await _repository.GetDeletedEntries(_userId);

    deletedEntries.Should().HaveCount(2);
    deletedEntries[0].JournalName.Should().Be("Journal");
    deletedEntries[0].DeletedOn.Should().Be(deletedOn);
    deletedEntries[0]
      .Entry.Should()
      .BeOfType<ScrapsEntry>()
      .Which.Should()
      .BeEquivalentTo(scrap);
    deletedEntries[1]
      .Entry.Should()
      .BeOfType<LogBookEntry>()
      .Which.Should()
      .BeEquivalentTo(logBookEntry);
  }

  [Test]
  public async Task Return_MostRecentFirst_And_DropTheOldest()
  {
    await Add(_userId, "oldest", "second oldest");

    for (var i = DeletedEntry.MaxCountPerUser - 2; i > 0; i--)
    {
      await Add(_userId, $"{i}");
    }

    await Add(_userId, "newest", "second newest");

    var titles = await GetTitles(_userId);
    titles.Should().HaveCount(DeletedEntry.MaxCountPerUser);
    titles.Take(3).Should().Equal("newest", "second newest", "1");
    titles.Should().NotContain(["oldest", "second oldest"]);
  }

  [Test]
  public async Task Remove_OnlyTheGivenOne()
  {
    await Add(_userId, "a", "b", "c");
    var deletedEntries = await _repository.GetDeletedEntries(_userId);

    await _repository.RemoveDeletedEntry(_userId, deletedEntries[1].Id!);

    (await GetTitles(_userId)).Should().Equal("a", "c");
  }

  [Test]
  public async Task Clear_All_And_AllowAddingAgain()
  {
    await Add(_userId, "a", "b");

    await _repository.ClearDeletedEntries(_userId);
    (await GetTitles(_userId)).Should().BeEmpty();

    await Add(_userId, "c");
    (await GetTitles(_userId)).Should().Equal("c");
  }

  [Test]
  public async Task LeaveOtherUsers_Untouched()
  {
    await Add(_userId, "mine");
    await Add(_otherUserId, "theirs");

    await _repository.ClearDeletedEntries(_userId);

    (await GetTitles(_otherUserId)).Should().Equal("theirs");
  }

  [Test]
  public async Task LeaveDeletedEntries_Untouched_When_UpsertingUser_LoadedBefore()
  {
    IUser loadedBefore = (await _repository.GetUser(_userId))!;
    await Add(_userId, "a");

    loadedBefore.DisplayName = "Me";
    await _repository.UpsertUser(loadedBefore);

    (await GetTitles(_userId)).Should().Equal("a");
    (await _repository.GetUser(_userId))!.DisplayName.Should().Be("Me");
  }

  [Test]
  public async Task NotLoadDeletedEntries_With_Users()
  {
    // Loading this would fail, as it is not a list.
    await _repository.Users.UpdateOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(_userId),
      new BsonDocument(
        "$set",
        new BsonDocument(nameof(UserDocument.DeletedEntries), "not a list")
      )
    );

    (await _repository.GetUser(_userId)).Should().NotBeNull();
    (await _repository.GetUser(UserName)).Should().NotBeNull();
    (await _repository.GetUsers(_userId)).Should().ContainSingle();
    (await _repository.GetAllUsers()).Should().HaveCount(2);

    Func<Task> load = () => _repository.GetDeletedEntries(_userId);
    await load.Should().ThrowAsync<FormatException>();
  }

  [Test]
  public async Task NotAllow_AccessingThoseOfOtherUser_Through_RestrictedRepository()
  {
    await Add(_otherUserId, "theirs");
    var id = (await _repository.GetDeletedEntries(_otherUserId))[0].Id!;
    TestUserRestrictedMongoRepository restricted =
      await Util.CreateUserRestrictedMongoRepository(UserName, _userId, true);

    Func<Task>[] attempts =
    [
      () => restricted.GetDeletedEntries(_otherUserId),
      () => restricted.AddDeletedEntries(_otherUserId, [Create("mine")]),
      () => restricted.RemoveDeletedEntry(_otherUserId, id),
      () => restricted.ClearDeletedEntries(_otherUserId),
    ];

    foreach (Func<Task> attempt in attempts)
    {
      await attempt.Should().ThrowAsync<NotAllowedOperationException>();
    }

    (await GetTitles(_otherUserId)).Should().Equal("theirs");
  }

  private Task Add(string userId, params string[] titles)
  {
    return _repository.AddDeletedEntries(
      userId,
      titles.Select(Create).ToArray()
    );
  }

  private async Task<string[]> GetTitles(string userId)
  {
    return (await _repository.GetDeletedEntries(userId))
      .Select(d => ((ScrapsEntry)d.Entry).Title)
      .ToArray();
  }

  private static DeletedEntry Create(string title)
  {
    return new DeletedEntry
    {
      Entry = new ScrapsEntry
      {
        Id = MongoUtil.GenerateNewIdAsString(),
        ParentId = MongoUtil.GenerateNewIdAsString(),
        Title = title,
      },
    };
  }
}
