using Engraved.Core.Domain.Users;

namespace Engraved.Core.Application.Persistence.Repositories;

public interface IUserRepository
{
  Task<IUser?> GetUser(string nameOrId);

  // Does not write the scratchpad, the deleted entries and the refresh tokens, not even for new users:
  // they are only ever written by their own methods (for the refresh tokens, see
  // IUnrestrictedRepository).
  Task<UpsertResult> UpsertUser(IUser user);

  // Writes nothing but the scratchpad, so that it neither overwrites nor is overwritten by
  // UpsertUser.
  Task UpdateScratchpad(string userId, UserScratchpad scratchpad);

  // The deleted entries are not part of the users returned by this repository. Like the scratchpad,
  // they are only ever written by the methods below. Both adding and getting them is done with the
  // most recent one first.
  Task AddDeletedEntries(string userId, DeletedEntry[] deletedEntries);

  Task<DeletedEntry[]> GetDeletedEntries(string userId);

  Task RemoveDeletedEntry(string userId, string deletedEntryId);

  Task ClearDeletedEntries(string userId);

  Task<IUser[]> GetUsers(params string[] userIds);

  Task<IUser[]> GetAllUsers();

  Task DeleteUser(string userId);
}
