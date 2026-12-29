using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;

namespace Engraved.Core.Application.Persistence.Repositories;

public interface IEntryRepository
{
  Task<IEntry[]> GetEntriesForJournal(
    string journalId,
    DateTime? fromDate = null,
    DateTime? toDate = null,
    IDictionary<string, string[]>? attributeValues = null,
    string? searchText = null,
    SortEntriesBy sortOrder = SortEntriesBy.DateTime
  );

  // Same as GetEntriesForJournal, for callers that have already loaded the journal. An unscoped
  // primitive: the journal must come from the scoped IJournalRepository, as that is what enforces
  // read access.
  Task<IEntry[]> GetEntriesForAccessibleJournal(
    IJournal journal,
    DateTime? fromDate = null,
    DateTime? toDate = null,
    IDictionary<string, string[]>? attributeValues = null,
    string? searchText = null,
    SortEntriesBy sortOrder = SortEntriesBy.DateTime,
    int? limit = null
  );

  Task<IEntry[]> SearchEntries(
    string? searchText = null,
    ScheduleMode? scheduleMode = null,
    JournalType[]? journalTypes = null,
    string[]? journalIds = null,
    int? limit = null,
    string? currentUserId = null,
    bool onlyConsiderTitle = false,
    bool matchAnyWord = false
  );

  Task<UpsertResult> UpsertEntry<TEntry>(TEntry entry)
    where TEntry : IEntry;

  Task DeleteEntry(string entryId);

  // deletes all entries of the given journal in one operation; used by the journal-deletion use case
  // (DeleteJournalCommandExecutor), which owns the "a journal's entries die with it" rule
  Task DeleteEntriesForJournal(string journalId);

  Task<IEntry?> GetEntry(string entryId);

  // Resolves the entry that owns a file. Like GetEntry this is an unscoped primitive: the caller
  // enforces read access on the parent journal (see GetFileUrlQueryExecutor).
  Task<IEntry?> GetEntryByFileId(string fileId);

  // Projects only the file ids of a journal's entries. DeleteEntriesForJournal is a bulk delete that
  // never loads the entries, so this is how the journal-deletion use case learns which blobs to
  // remove without pulling every entry into memory.
  Task<string[]> GetFileIdsForJournal(string journalId);
}
