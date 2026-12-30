using Engraved.Core.Application.Permissions;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Users;

namespace Engraved.Core.Application.Commands.Journals.EditPermissions;

public class EditJournalPermissionsCommandExecutor(
  IJournalRepository journalRepository,
  Lazy<IUser> currentUser,
  PermissionsEnsurer permissionsEnsurer
) : ICommandExecutor<EditJournalPermissionsCommand>
{
  public async Task<CommandResult> Execute(
    EditJournalPermissionsCommand command
  )
  {
    if (string.IsNullOrEmpty(command.JournalId))
    {
      throw new InvalidCommandException(
        command,
        $"{nameof(EditJournalPermissionsCommand.JournalId)} is required"
      );
    }

    IJournal? journal = await journalRepository.GetJournal(command.JournalId);

    // Modifying permissions requires write access. The UpdateJournalPermissions write guard below would also
    // reject, but checking up front keeps PermissionsEnsurer from creating user records on behalf
    // of a caller that is not allowed to grant anything.
    if (
      journal == null
      || !JournalAccessPolicy.HasAccess(
        journal,
        currentUser.Value.Id,
        PermissionKind.Write
      )
    )
    {
      throw new NotAllowedOperationException(
        "Journal doesn't exist or you do not have permissions."
      );
    }

    var userIdsBefore = JournalAccessPolicy.GetUserIdsWithAccess(journal);

    if (command.Permissions?.Count > 0)
    {
      // EnsurePermissions creates records for users that receive a permission for the first time
      // and mutates journal.Permissions in place; the update persists nothing but them.
      await permissionsEnsurer.EnsurePermissions(journal, command.Permissions);
      await journalRepository.UpdateJournalPermissions(
        journal.Id!,
        journal.Permissions
      );
    }

    // users are affected that have permissions before or after
    var userIdsWithAccess = userIdsBefore
      .Union(JournalAccessPolicy.GetUserIdsWithAccess(journal))
      .Distinct()
      .ToArray();

    return new CommandResult(command.JournalId, userIdsWithAccess);
  }
}
