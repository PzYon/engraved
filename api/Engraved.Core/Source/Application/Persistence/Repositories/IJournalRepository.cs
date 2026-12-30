using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Schedules;

namespace Engraved.Core.Application.Persistence.Repositories;

public interface IJournalRepository
{
  Task<IJournal[]> GetAllJournals(
    string? searchText = null,
    ScheduleMode? scheduleMode = null,
    JournalType[]? journalTypes = null,
    string[]? journalIds = null,
    int? limit = null,
    string? currentUserId = null,
    bool matchAnyWord = false
  );

  Task<IJournal?> GetJournal(string journalId);

  Task<UpsertResult> UpsertJournal(IJournal journal);

  // UpsertJournal writes the whole journal, and with it undoes whatever was changed since the journal
  // was loaded. The methods below write nothing but the given field. They do nothing if the journal
  // does not exist (anymore).
  Task UpdateJournalEditedOn(string journalId, DateTime editedOn);

  Task UpdateJournalPermissions(string journalId, UserPermissions permissions);

  // Removes the user's schedule if there is none given.
  Task UpdateJournalSchedule(
    string journalId,
    string userId,
    Schedule? schedule
  );

  Task DeleteJournal(string journalId);
}
