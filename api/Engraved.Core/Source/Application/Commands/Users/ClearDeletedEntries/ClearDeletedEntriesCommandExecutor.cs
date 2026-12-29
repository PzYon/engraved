using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;

namespace Engraved.Core.Application.Commands.Users.ClearDeletedEntries;

public class ClearDeletedEntriesCommandExecutor(
  IUserRepository userRepository,
  Lazy<IUser> currentUser
) : ICommandExecutor<ClearDeletedEntriesCommand>
{
  public async Task<CommandResult> Execute(ClearDeletedEntriesCommand command)
  {
    var userId = currentUser.Value.Id!;

    await userRepository.ClearDeletedEntries(userId);

    return new CommandResult(userId, []);
  }
}
