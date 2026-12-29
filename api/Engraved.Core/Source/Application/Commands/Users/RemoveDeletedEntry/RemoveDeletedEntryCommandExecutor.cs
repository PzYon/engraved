using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;

namespace Engraved.Core.Application.Commands.Users.RemoveDeletedEntry;

public class RemoveDeletedEntryCommandExecutor(
  IUserRepository userRepository,
  Lazy<IUser> currentUser
) : ICommandExecutor<RemoveDeletedEntryCommand>
{
  public async Task<CommandResult> Execute(RemoveDeletedEntryCommand command)
  {
    if (string.IsNullOrEmpty(command.DeletedEntryId))
    {
      throw new InvalidCommandException(
        command,
        $"{nameof(RemoveDeletedEntryCommand.DeletedEntryId)} is required"
      );
    }

    await userRepository.RemoveDeletedEntry(
      currentUser.Value.Id!,
      command.DeletedEntryId
    );

    return new CommandResult(command.DeletedEntryId, []);
  }
}
