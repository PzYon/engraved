using Engraved.Core.Application.Files;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;

namespace Engraved.Core.Application.Commands.Journals.Delete;

public class DeleteJournalCommandExecutor(
  IJournalRepository journalRepository,
  IEntryRepository entryRepository,
  IFileStore fileStore,
  DeletedEntriesRecorder deletedEntriesRecorder
) : ICommandExecutor<DeleteJournalCommand>
{
  private const int MaxRecordedEntries = 15;

  public async Task<CommandResult> Execute(DeleteJournalCommand command)
  {
    IJournal? journal = await journalRepository.GetJournal(command.JournalId);
    if (journal == null)
    {
      return new CommandResult();
    }

    // Collected before the entries go: DeleteEntriesForJournal is a bulk delete that never loads
    // them, so afterwards there is nothing left to learn the file ids from.
    var fileIds = await entryRepository.GetFileIdsForJournal(command.JournalId);

    IEntry[] entriesToRecord = await GetEntriesToRecord(journal);

    // a journal's entries die with it - this cascade is a use-case rule and therefore lives here,
    // not in the repository
    await entryRepository.DeleteEntriesForJournal(command.JournalId);
    await journalRepository.DeleteJournal(command.JournalId);

    await deletedEntriesRecorder.Record(journal, entriesToRecord);

    // After the documents are gone, for the same reason as in DeleteEntryCommandExecutor: this order
    // fails towards an unreferenced blob rather than towards an entry pointing at a missing file.
    foreach (var fileId in fileIds)
    {
      await fileStore.Delete(fileId);
    }

    return new CommandResult(
      command.JournalId,
      JournalAccessPolicy.GetUserIdsWithAccess(journal)
    );
  }

  private async Task<IEntry[]> GetEntriesToRecord(IJournal journal)
  {
    return DeletedEntriesRecorder.IsRecorded(journal.Type)
      ? await entryRepository.GetEntriesForAccessibleJournal(
        journal,
        sortOrder: journal.Type.GetEntriesSortOrder(),
        limit: MaxRecordedEntries
      )
      : [];
  }
}
