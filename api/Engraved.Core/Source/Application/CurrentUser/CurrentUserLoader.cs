using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;

namespace Engraved.Core.Application.CurrentUser;

// Loads the current user from the database, at most once per instance (one per request scope).
public class CurrentUserLoader(
  IUserRepository userRepository,
  ICurrentUserService currentUserService
)
{
  private IUser? _user;

  // Only a loaded user is remembered, not a failure: the user may be created later in the same
  // request (see TestDataController).
  public async Task<IUser> Load()
  {
    return _user ??= await LoadFromDatabase();
  }

  // The Lazy<IUser> is shared by the UserReadScope, the JournalWriteGuard and all consumers. It can
  // only wait synchronously, so Load should have been awaited before: CurrentUserFilter does that
  // for every authenticated request.
  public Lazy<IUser> CreateLazy()
  {
    return new Lazy<IUser>(() => Load().GetAwaiter().GetResult());
  }

  private async Task<IUser> LoadFromDatabase()
  {
    var name = currentUserService.GetUserName();
    if (string.IsNullOrEmpty(name))
    {
      throw new NotAllowedOperationException("Current user is not available.");
    }

    return await userRepository.GetUser(name)
      ?? throw new NotAllowedOperationException(
        $"Current user '{name}' does not exist."
      );
  }
}
