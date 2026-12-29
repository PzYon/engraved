using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Users;
using Microsoft.Extensions.Logging;

namespace Engraved.Core.Application.Commands;

// Remembers deleted entries for the user who deleted them. Only call this after the deletion has
// succeeded: that is what checks the permissions, and loading an entry does not.
public class DeletedEntriesRecorder(
  IUserRepository userRepository,
  Lazy<IUser> currentUser,
  IDateService dateService,
  ILogger<DeletedEntriesRecorder> logger
)
{
  public static bool IsRecorded(JournalType journalType)
  {
    return journalType is JournalType.Scraps or JournalType.LogBook;
  }

  // Expects the most recent entry first.
  public async Task Record(IJournal journal, params IEntry[] entries)
  {
    if (!IsRecorded(journal.Type) || entries.Length == 0)
    {
      return;
    }

    DateTime deletedOn = dateService.UtcNow;

    try
    {
      await userRepository.AddDeletedEntries(
        currentUser.Value.Id!,
        entries
          .Select(entry => new DeletedEntry
          {
            Entry = entry,
            JournalName = journal.Name,
            DeletedOn = deletedOn,
          })
          .ToArray()
      );
    }
    catch (Exception e)
    {
      // The entries are gone already, so failing here (e.g. because the user document would exceed
      // the size limit of the database) would only keep the rest of the deletion from completing.
      logger.LogError(
        e,
        "Failed to record {Count} deleted entries",
        entries.Length
      );
    }
  }
}
