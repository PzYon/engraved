using System.Linq.Expressions;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Persistence.Mongo.DocumentTypes.Entries;
using MongoDB.Bson;
using MongoDB.Driver;

namespace Engraved.Persistence.Mongo.Repositories;

// Entry data access. Note that this repository takes no IReadScope: entry read-scoping is derived
// entirely from journal permissions, so GetEntriesForJournal delegates the permission decision to
// the (scoped) journal repository, while GetEntriesForAccessibleJournal, SearchEntries and GetEntry
// are unscoped primitives whose callers enforce access themselves (see the comments on those methods).
public class MongoEntryRepository(
  MongoDatabaseClient mongoDatabaseClient,
  MongoJournalRepository journalRepository
) : IEntryRepository
{
  private IMongoCollection<EntryDocument> EntriesCollection =>
    mongoDatabaseClient.EntriesCollection;

  public async Task<IEntry[]> GetEntriesForJournal(
    string journalId,
    DateTime? fromDate = null,
    DateTime? toDate = null,
    IDictionary<string, string[]>? attributeValues = null,
    string? searchText = null,
    SortEntriesBy sortOrder = SortEntriesBy.DateTime
  )
  {
    // permission gate: the scoped journal repository returns null when the caller may not read the
    // journal, in which case its entries are hidden too
    IJournal? journal = await journalRepository.GetJournal(journalId);
    if (journal == null)
    {
      return [];
    }

    return await GetEntriesForAccessibleJournal(
      journal,
      fromDate,
      toDate,
      attributeValues,
      searchText,
      sortOrder
    );
  }

  // Unscoped primitive: this method does NOT enforce journal read-permission. It trusts the caller to
  // pass a journal that was loaded through the scoped journal repository, which spares loading it a
  // second time. Pinned by
  // UserRestrictedMongoRepository_Permissions_Should.GetEntriesForAccessibleJournal_IsUnscoped_TrustsCallerProvidedJournal.
  public async Task<IEntry[]> GetEntriesForAccessibleJournal(
    IJournal journal,
    DateTime? fromDate = null,
    DateTime? toDate = null,
    IDictionary<string, string[]>? attributeValues = null,
    string? searchText = null,
    SortEntriesBy sortOrder = SortEntriesBy.DateTime,
    int? limit = null
  )
  {
    var filters = new List<FilterDefinition<EntryDocument>>
    {
      Builders<EntryDocument>.Filter.Where(d => d.ParentId == journal.Id),
    };

    if (!string.IsNullOrEmpty(searchText))
    {
      filters.AddRange(
        FreeTextFilters.Build(
          searchText,
          false,
          GetFreeTextFields(onlyConsiderTitle: false, includeFileNames: true)
        )
      );
    }

    if (fromDate.HasValue)
    {
      filters.Add(
        Builders<EntryDocument>.Filter.Where(d => d.DateTime >= fromDate.Value)
      );
    }

    if (toDate.HasValue)
    {
      filters.Add(
        Builders<EntryDocument>.Filter.Where(d =>
          d.DateTime < toDate.Value.AddDays(1)
        )
      );
    }

    if (attributeValues != null)
    {
      filters.AddRange(
        attributeValues.Select(attributeValue =>
          Builders<EntryDocument>.Filter.In(
            $"JournalAttributeValues.{attributeValue.Key}",
            attributeValue.Value
          )
        )
      );
    }

    SortDefinition<EntryDocument> sort =
      sortOrder == SortEntriesBy.EditedOn
        ? Builders<EntryDocument>.Sort.Descending(d => d.EditedOn)
        : Builders<EntryDocument>.Sort.Descending(d => d.DateTime);

    var entries = await EntriesCollection
      .Find(Builders<EntryDocument>.Filter.And(filters))
      .Sort(sort)
      .Limit(limit)
      .ToListAsync();

    return entries.Select(EntryDocumentMapper.FromDocument).ToArray();
  }

  // Unscoped primitive: this method does NOT enforce journal read-permission. It trusts the
  // journalIds supplied by the caller. The only scoped caller, SearchEntriesQueryExecutor, first
  // resolves the current user's accessible journals (via the scoped GetAllJournals) and passes
  // those ids in, so read access is enforced there. Pinned by
  // UserRestrictedMongoRepository_Permissions_Should.SearchEntries_IsUnscoped_TrustsCallerProvidedJournalIds.
  public async Task<IEntry[]> SearchEntries(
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
    // null means "do not restrict by journal", an empty list means "no journals". Treating the latter
    // like the former would return the entries of all users to a user without any journals.
    if (journalIds is { Length: 0 })
    {
      return [];
    }

    var filters = new List<FilterDefinition<EntryDocument>>();

    if (!string.IsNullOrEmpty(searchText))
    {
      filters.AddRange(
        FreeTextFilters.Build(
          searchText,
          matchAnyWord,
          GetFreeTextFields(onlyConsiderTitle, includeFileNames: !matchAnyWord)
        )
      );
    }

    if (journalIds != null)
    {
      filters.Add(
        Builders<EntryDocument>.Filter.In(d => d.ParentId, journalIds)
      );
    }

    if (journalTypes is { Length: > 0 })
    {
      filters.Add(
        Builders<EntryDocument>.Filter.Or(
          journalTypes.Select(t =>
            Builders<EntryDocument>.Filter.Where(GetIsEntryTypeExpression(t))
          )
        )
      );
    }

    if (scheduleMode == ScheduleMode.AnySchedule)
    {
      filters.Add(ScheduleFilters.HasAnySchedule<EntryDocument>());
    }
    else if (scheduleMode == ScheduleMode.CurrentUserOnly)
    {
      if (string.IsNullOrEmpty(currentUserId))
      {
        throw new ArgumentException(
          "Current user id is required",
          nameof(currentUserId)
        );
      }

      filters.Add(GetHasScheduleForCurrentUserFilter(currentUserId));
    }

    // Ordering is done at the DB level (see defaultSort below, and the CurrentUserFirst branch in
    // LoadDocuments). We deliberately do NOT re-order scheduled entries to the front here: the entries
    // tab (ScheduleMode.None) must stay sorted purely by edited date, and the scheduled tab
    // (CurrentUserOnly) already contains only scheduled entries.
    return await LoadData(
      limit,
      scheduleMode,
      currentUserId,
      filters,
      Builders<EntryDocument>
        .Sort.Descending(d => d.EditedOn)
        .Descending(d => d.Id)
    );
  }

  public async Task<UpsertResult> UpsertEntry<TEntry>(TEntry entry)
    where TEntry : IEntry
  {
    EntryDocument document = EntryDocumentMapper.ToDocument(entry);

    ReplaceOneResult? replaceOneResult =
      await EntriesCollection.ReplaceOneAsync(
        MongoUtil.GetDocumentByIdFilter<EntryDocument>(entry.Id),
        document,
        new ReplaceOptions { IsUpsert = true }
      );

    return MongoUtil.CreateUpsertResult(entry.Id, replaceOneResult);
  }

  public async Task DeleteEntry(string entryId)
  {
    await EntriesCollection.DeleteOneAsync(
      MongoUtil.GetDocumentByIdFilter<EntryDocument>(entryId)
    );
  }

  public async Task DeleteEntriesForJournal(string journalId)
  {
    await EntriesCollection.DeleteManyAsync(
      Builders<EntryDocument>.Filter.Where(d => d.ParentId == journalId)
    );
  }

  // Unscoped primitive: GetEntry does NOT enforce read-permission on the parent journal. The
  // client-facing single-entry read enforces access in GetEntryQueryExecutor; command executors use
  // it as a load-for-modify primitive and rely on the subsequent UpsertEntry/DeleteEntry write
  // checks. Pinned by
  // UserRestrictedMongoRepository_Permissions_Should.GetEntry_IsUnscoped_ReturnsEntry_EvenWithoutJournalPermission.
  public async Task<IEntry?> GetEntry(string entryId)
  {
    if (string.IsNullOrEmpty(entryId))
    {
      throw new ArgumentNullException(nameof(entryId), "Id must be specified.");
    }

    EntryDocument? document = await EntriesCollection
      .Find(MongoUtil.GetDocumentByIdFilter<EntryDocument>(entryId))
      .FirstOrDefaultAsync();

    return document == null ? null : EntryDocumentMapper.FromDocument(document);
  }

  // Unscoped primitive, for the same reason as GetEntry above: the caller (GetFileUrlQueryExecutor)
  // enforces read access on the parent journal. Needs an index on "Files.Id".
  public async Task<IEntry?> GetEntryByFileId(string fileId)
  {
    if (string.IsNullOrEmpty(fileId))
    {
      throw new ArgumentNullException(
        nameof(fileId),
        "File id must be specified."
      );
    }

    // Sorted by id so that a file id which somehow ends up on more than one entry always resolves to
    // the same one. FileAcceptor is what should keep that from happening; this makes the outcome
    // predictable rather than depending on which document the server happens to return first.
    EntryDocument? document = await EntriesCollection
      .Find(
        Builders<EntryDocument>.Filter.ElemMatch(
          d => d.Files,
          f => f.Id == fileId
        )
      )
      .Sort(Builders<EntryDocument>.Sort.Ascending(d => d.Id))
      .FirstOrDefaultAsync();

    return document == null ? null : EntryDocumentMapper.FromDocument(document);
  }

  public async Task<string[]> GetFileIdsForJournal(string journalId)
  {
    // Projects the field itself rather than a trimmed EntryDocument: the document type is
    // polymorphic, so a projection that drops the type discriminator cannot be deserialized back
    // into it.
    List<FileRefSubDocument[]> filesPerEntry = await EntriesCollection
      .Find(Builders<EntryDocument>.Filter.Where(d => d.ParentId == journalId))
      .Project(d => d.Files)
      .ToListAsync();

    // Null rather than an empty array for entries written before the field existed: a projection of
    // a missing element has nothing to deserialize, so the property initializer never runs.
    return filesPerEntry
      .SelectMany(files => files ?? [])
      .Select(f => f.Id)
      .ToArray();
  }

  private async Task<IEntry[]> LoadData(
    int? limit,
    ScheduleMode? scheduleMode,
    string? currentUserId,
    List<FilterDefinition<EntryDocument>> filters,
    SortDefinition<EntryDocument> defaultSort
  )
  {
    List<EntryDocument> documents = await LoadDocuments(
      limit,
      scheduleMode,
      currentUserId,
      filters,
      defaultSort
    );

    return documents.Select(EntryDocumentMapper.FromDocument).ToArray();
  }

  private async Task<List<EntryDocument>> LoadDocuments(
    int? limit,
    ScheduleMode? scheduleMode,
    string? currentUserId,
    List<FilterDefinition<EntryDocument>> filters,
    SortDefinition<EntryDocument> defaultSort
  )
  {
    if (scheduleMode != ScheduleMode.CurrentUserFirst)
    {
      return await EntriesCollection
        .Find(
          filters.Count > 0
            ? Builders<EntryDocument>.Filter.And(filters)
            : Builders<EntryDocument>.Filter.Empty
        )
        .Sort(defaultSort)
        .Limit(limit)
        .ToListAsync();
    }

    if (string.IsNullOrEmpty(currentUserId))
    {
      throw new ArgumentException(
        $"\"{nameof(currentUserId)}\" must be specified when using {ScheduleMode.CurrentUserFirst}."
      );
    }

    var entries = await EntriesCollection
      .Find(
        Builders<EntryDocument>.Filter.And(
          filters.Union([GetHasScheduleForCurrentUserFilter(currentUserId)])
        )
      )
      .Sort(
        Builders<EntryDocument>.Sort.Ascending(d =>
          d.Schedules[currentUserId].NextOccurrence
        )
      )
      .Limit(limit)
      .ToListAsync();

    var foundIds = entries.Select(e => e.Id).ToArray();

    entries.AddRange(
      await EntriesCollection
        .Find(
          Builders<EntryDocument>.Filter.And(
            filters.Concat([
              Builders<EntryDocument>.Filter.Nin(d => d.Id, foundIds),
            ])
          )
        )
        .Sort(defaultSort)
        .Limit(limit - entries.Count)
        .ToListAsync()
    );

    return entries;
  }

  // Attachment file names are searched alongside the text, so that a scrap can be found by what is
  // attached to it. Two searches deliberately leave them out: the title-only search exists to be
  // narrow, and the match-any-word search collects candidates for "related items", which ranks them
  // on title and notes alone - an entry matched purely by a file name would score zero there.
  private static FieldDefinition<EntryDocument>[] GetFreeTextFields(
    bool onlyConsiderTitle,
    bool includeFileNames
  )
  {
    FieldDefinition<EntryDocument> title = Field(d =>
      ((ScrapsEntryDocument)d).Title!
    );

    if (onlyConsiderTitle)
    {
      return [title];
    }

    FieldDefinition<EntryDocument> notes = Field(d => d.Notes!);

    return includeFileNames
      ?
      [
        title,
        notes,
        new StringFieldDefinition<EntryDocument>("Files.FileName"),
      ]
      : [title, notes];
  }

  // ExpressionFieldDefinition takes an untyped LambdaExpression, so an inlined lambda has no
  // inferable delegate type - this gives it one.
  private static FieldDefinition<EntryDocument> Field(
    Expression<Func<EntryDocument, object>> expression
  )
  {
    return new ExpressionFieldDefinition<EntryDocument>(expression);
  }

  private static FilterDefinition<EntryDocument> GetHasScheduleForCurrentUserFilter(
    string currentUserId
  )
  {
    // "scheduled" means the user has a schedule with a pending occurrence. A schedule sub-document is
    // kept around after it has fired (with NextOccurrence set to null), so checking mere existence of
    // the sub-document would wrongly surface already-fired schedules as "scheduled".
    return Builders<EntryDocument>.Filter.And(
      Builders<EntryDocument>.Filter.Exists($"Schedules.{currentUserId}"),
      Builders<EntryDocument>.Filter.Ne(
        $"Schedules.{currentUserId}.NextOccurrence",
        BsonNull.Value
      )
    );
  }

  private static Expression<Func<EntryDocument, bool>> GetIsEntryTypeExpression(
    JournalType journalType
  )
  {
    switch (journalType)
    {
      case JournalType.Counter:
        return d => d.GetType() == typeof(CounterEntryDocument);
      case JournalType.Gauge:
        return d => d.GetType() == typeof(GaugeEntryDocument);
      case JournalType.Timer:
        return d => d.GetType() == typeof(TimerEntryDocument);
      case JournalType.Scraps:
        return d => d.GetType() == typeof(ScrapsEntryDocument);
      case JournalType.LogBook:
        return d => d.GetType() == typeof(LogBookEntryDocument);
      default:
        throw new ArgumentOutOfRangeException(
          nameof(journalType),
          journalType,
          $"{nameof(GetIsEntryTypeExpression)} not defined for {journalType}."
        );
    }
  }
}
