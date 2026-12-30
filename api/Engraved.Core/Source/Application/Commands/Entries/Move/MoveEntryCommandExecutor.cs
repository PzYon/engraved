using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;

namespace Engraved.Core.Application.Commands.Entries.Move;

public class MoveEntryCommandExecutor(
  IJournalRepository journalRepository,
  IEntryRepository entryRepository,
  IDateService dateService
) : ICommandExecutor<MoveEntryCommand>
{
  public async Task<CommandResult> Execute(MoveEntryCommand command)
  {
    // can user access target journal?
    IJournal? targetJournal = await journalRepository.GetJournal(
      command.TargetJournalId
    );
    if (targetJournal == null)
    {
      return new CommandResult();
    }

    // can user access entry?
    IEntry? entry = await entryRepository.GetEntry(command.EntryId);
    if (entry == null)
    {
      return new CommandResult();
    }

    // update source journal EditedOn
    IJournal sourceJournal = (
      await journalRepository.GetJournal(entry.ParentId)
    )!;
    await journalRepository.UpdateJournalEditedOn(
      sourceJournal.Id!,
      dateService.UtcNow
    );

    // update target journal EditedOn
    await journalRepository.UpdateJournalEditedOn(
      targetJournal.Id!,
      dateService.UtcNow
    );

    // update entry
    entry.EditedOn = dateService.UtcNow;
    entry.DateTime = dateService.UtcNow;
    entry.ParentId = targetJournal.Id!;
    await entryRepository.UpsertEntry(entry);

    // use the source journal loaded above: entry.ParentId already points to the target here,
    // so re-loading via the entry would wrongly derive both sides from the target journal.
    var affectedUserIds = JournalAccessPolicy
      .GetUserIdsWithAccess(targetJournal)
      .Union(JournalAccessPolicy.GetUserIdsWithAccess(sourceJournal))
      .ToArray();

    return new CommandResult(command.EntryId, affectedUserIds);
  }
}
