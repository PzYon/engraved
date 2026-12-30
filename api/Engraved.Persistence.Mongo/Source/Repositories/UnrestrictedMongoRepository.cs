using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Schedules;
using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo.DocumentTypes;
using Engraved.Persistence.Mongo.DocumentTypes.Entries;
using Engraved.Persistence.Mongo.DocumentTypes.Journals;
using Engraved.Persistence.Mongo.DocumentTypes.Users;
using Engraved.Persistence.Mongo.Scoping;
using MongoDB.Bson;
using MongoDB.Driver;

namespace Engraved.Persistence.Mongo.Repositories;

// Full persistence access with no permission/user scoping: composes the plain per-aggregate
// repositories (reads shaped by UnrestrictedReadScope, no write guards), plus the
// inherently-unrestricted maintenance operations (keep-alive, global counts). Exists as a class
// only because IUnrestrictedRepository is the deliberate, greppable seam for unrestricted access.
public class UnrestrictedMongoRepository : IUnrestrictedRepository
{
  private const string RandomDocId = "63f949da880b5bf2518be721";

  private readonly MongoDatabaseClient _mongoDatabaseClient;
  private readonly MongoUserRepository _userRepository;
  private readonly MongoJournalRepository _journalRepository;
  private readonly MongoEntryRepository _entryRepository;

  public UnrestrictedMongoRepository(MongoDatabaseClient mongoDatabaseClient)
  {
    _mongoDatabaseClient = mongoDatabaseClient;

    _userRepository = new MongoUserRepository(mongoDatabaseClient);
    _journalRepository = new MongoJournalRepository(
      mongoDatabaseClient,
      UnrestrictedReadScope.Instance
    );
    _entryRepository = new MongoEntryRepository(
      mongoDatabaseClient,
      _journalRepository
    );
  }

  public Task<IUser?> GetUser(string? nameOrId)
  {
    return _userRepository.GetUser(nameOrId);
  }

  public Task<UpsertResult> UpsertUser(IUser user)
  {
    return _userRepository.UpsertUser(user);
  }

  public Task AddRefreshToken(string userId, RefreshToken token)
  {
    return _userRepository.AddRefreshToken(userId, token);
  }

  public Task<bool> ReplaceRefreshToken(
    string userId,
    string replacedTokenHash,
    DateTime replacedTokenExpiresAt,
    RefreshToken newToken
  )
  {
    return _userRepository.ReplaceRefreshToken(
      userId,
      replacedTokenHash,
      replacedTokenExpiresAt,
      newToken
    );
  }

  public Task RemoveRefreshToken(string userId, string tokenHash)
  {
    return _userRepository.RemoveRefreshToken(userId, tokenHash);
  }

  public Task RemoveOtherRefreshTokens(string userId, string tokenHashToKeep)
  {
    return _userRepository.RemoveOtherRefreshTokens(userId, tokenHashToKeep);
  }

  public Task RemoveExpiredRefreshTokens(string userId, DateTime now)
  {
    return _userRepository.RemoveExpiredRefreshTokens(userId, now);
  }

  public Task UpdateScratchpad(string userId, UserScratchpad scratchpad)
  {
    return _userRepository.UpdateScratchpad(userId, scratchpad);
  }

  public Task AddDeletedEntries(string userId, DeletedEntry[] deletedEntries)
  {
    return _userRepository.AddDeletedEntries(userId, deletedEntries);
  }

  public Task<DeletedEntry[]> GetDeletedEntries(string userId)
  {
    return _userRepository.GetDeletedEntries(userId);
  }

  public Task RemoveDeletedEntry(string userId, string deletedEntryId)
  {
    return _userRepository.RemoveDeletedEntry(userId, deletedEntryId);
  }

  public Task ClearDeletedEntries(string userId)
  {
    return _userRepository.ClearDeletedEntries(userId);
  }

  public Task<IUser[]> GetUsers(params string[] userIds)
  {
    return _userRepository.GetUsers(userIds);
  }

  public Task<IUser[]> GetAllUsers()
  {
    return _userRepository.GetAllUsers();
  }

  public Task DeleteUser(string userId)
  {
    return _userRepository.DeleteUser(userId);
  }

  public Task<IJournal[]> GetAllJournals(
    string? searchText = null,
    ScheduleMode? scheduleMode = null,
    JournalType[]? journalTypes = null,
    string[]? journalIds = null,
    int? limit = null,
    string? currentUserId = null,
    bool matchAnyWord = false
  )
  {
    return _journalRepository.GetAllJournals(
      searchText,
      scheduleMode,
      journalTypes,
      journalIds,
      limit,
      currentUserId,
      matchAnyWord
    );
  }

  public Task<IJournal?> GetJournal(string journalId)
  {
    return _journalRepository.GetJournal(journalId);
  }

  public Task<UpsertResult> UpsertJournal(IJournal journal)
  {
    return _journalRepository.UpsertJournal(journal);
  }

  public Task UpdateJournalEditedOn(string journalId, DateTime editedOn)
  {
    return _journalRepository.UpdateJournalEditedOn(journalId, editedOn);
  }

  public Task UpdateJournalPermissions(
    string journalId,
    UserPermissions permissions
  )
  {
    return _journalRepository.UpdateJournalPermissions(journalId, permissions);
  }

  public Task UpdateJournalSchedule(
    string journalId,
    string userId,
    Schedule? schedule
  )
  {
    return _journalRepository.UpdateJournalSchedule(
      journalId,
      userId,
      schedule
    );
  }

  public Task DeleteJournal(string journalId)
  {
    return _journalRepository.DeleteJournal(journalId);
  }

  public Task<IEntry[]> GetEntriesForJournal(
    string journalId,
    DateTime? fromDate = null,
    DateTime? toDate = null,
    IDictionary<string, string[]>? attributeValues = null,
    string? searchText = null,
    SortEntriesBy sortOrder = SortEntriesBy.DateTime
  )
  {
    return _entryRepository.GetEntriesForJournal(
      journalId,
      fromDate,
      toDate,
      attributeValues,
      searchText,
      sortOrder
    );
  }

  public Task<IEntry[]> GetEntriesForAccessibleJournal(
    IJournal journal,
    DateTime? fromDate = null,
    DateTime? toDate = null,
    IDictionary<string, string[]>? attributeValues = null,
    string? searchText = null,
    SortEntriesBy sortOrder = SortEntriesBy.DateTime,
    int? limit = null
  )
  {
    return _entryRepository.GetEntriesForAccessibleJournal(
      journal,
      fromDate,
      toDate,
      attributeValues,
      searchText,
      sortOrder,
      limit
    );
  }

  public Task<IEntry[]> SearchEntries(
    string? searchText,
    ScheduleMode? scheduleMode = null,
    JournalType[]? journalTypes = null,
    string[]? journalIds = null,
    int? limit = null,
    string? currentUserId = null,
    bool onlyConsiderTitle = false,
    bool matchAnyWord = false
  )
  {
    return _entryRepository.SearchEntries(
      searchText,
      scheduleMode,
      journalTypes,
      journalIds,
      limit,
      currentUserId,
      onlyConsiderTitle,
      matchAnyWord
    );
  }

  public Task<UpsertResult> UpsertEntry<TEntry>(TEntry entry)
    where TEntry : IEntry
  {
    return _entryRepository.UpsertEntry(entry);
  }

  public Task DeleteEntry(string entryId)
  {
    return _entryRepository.DeleteEntry(entryId);
  }

  public Task DeleteEntriesForJournal(string journalId)
  {
    return _entryRepository.DeleteEntriesForJournal(journalId);
  }

  public Task<IEntry?> GetEntry(string entryId)
  {
    return _entryRepository.GetEntry(entryId);
  }

  public Task<IEntry?> GetEntryByFileId(string fileId)
  {
    return _entryRepository.GetEntryByFileId(fileId);
  }

  public Task<string[]> GetFileIdsForJournal(string journalId)
  {
    return _entryRepository.GetFileIdsForJournal(journalId);
  }

  public async Task WakeMeUp()
  {
    await _mongoDatabaseClient.UsersCollection.FindAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(RandomDocId)
    );
  }

  public async Task<long> CountAllUsers()
  {
    return await _mongoDatabaseClient.UsersCollection.EstimatedDocumentCountAsync();
  }

  public async Task<long> CountAllEntries()
  {
    return await _mongoDatabaseClient.EntriesCollection.EstimatedDocumentCountAsync();
  }

  public async Task<long> CountAllJournals()
  {
    return await _mongoDatabaseClient.JournalsCollection.EstimatedDocumentCountAsync();
  }

  public async Task<long> CountJournalsForUser(string userId)
  {
    return await _mongoDatabaseClient.JournalsCollection.CountDocumentsAsync(
      Builders<JournalDocument>.Filter.Where(d => d.UserId == userId)
    );
  }

  public async Task<long> CountEntriesForUser(string userId)
  {
    var journalIds = await GetJournalIdsForUser(userId);
    if (journalIds.Length == 0)
    {
      return 0;
    }

    return await _mongoDatabaseClient.EntriesCollection.CountDocumentsAsync(
      Builders<EntryDocument>.Filter.In(d => d.ParentId, journalIds)
    );
  }

  public async Task<string[]> GetJournalIdsForUser(string userId)
  {
    var ids = await _mongoDatabaseClient
      .JournalsCollection.Find(
        Builders<JournalDocument>.Filter.Where(d => d.UserId == userId)
      )
      .Project(d => d.Id)
      .ToListAsync();

    return ids.Select(id => id.ToString()).ToArray();
  }

  public Task MarkJournalAsNotified(
    string journalId,
    string userId,
    DateTime occurrence,
    DateTime notifiedOn,
    string? notificationId
  )
  {
    return MarkAsNotified(
      _mongoDatabaseClient.JournalsCollection,
      journalId,
      userId,
      occurrence,
      notifiedOn,
      notificationId
    );
  }

  public Task MarkEntryAsNotified(
    string entryId,
    string userId,
    DateTime occurrence,
    DateTime notifiedOn,
    string? notificationId
  )
  {
    return MarkAsNotified(
      _mongoDatabaseClient.EntriesCollection,
      entryId,
      userId,
      occurrence,
      notifiedOn,
      notificationId
    );
  }

  private static async Task MarkAsNotified<TDocument>(
    IMongoCollection<TDocument> collection,
    string documentId,
    string userId,
    DateTime occurrence,
    DateTime notifiedOn,
    string? notificationId
  )
    where TDocument : IScheduledDocument
  {
    var schedulePath = $"{nameof(IScheduledDocument.Schedules)}.{userId}";

    var hasOccurrence = new BsonDocument(
      $"{schedulePath}.{nameof(ScheduleSubDocument.NextOccurrence)}",
      new BsonDateTime(occurrence)
    );

    var notificationFields = new BsonDocument
    {
      {
        $"{schedulePath}.{nameof(ScheduleSubDocument.NotifiedOn)}",
        new BsonDateTime(notifiedOn)
      },
      {
        $"{schedulePath}.{nameof(ScheduleSubDocument.NotificationId)}",
        (BsonValue?)notificationId ?? BsonNull.Value
      },
    };

    await collection.UpdateOneAsync(
      Builders<TDocument>.Filter.And(
        MongoUtil.GetDocumentByIdFilter<TDocument>(documentId),
        hasOccurrence
      ),
      new BsonDocument("$set", notificationFields)
    );
  }
}
