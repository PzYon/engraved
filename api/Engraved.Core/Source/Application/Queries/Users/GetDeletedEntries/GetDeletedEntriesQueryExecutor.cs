using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;

namespace Engraved.Core.Application.Queries.Users.GetDeletedEntries;

public class GetDeletedEntriesQueryExecutor(
  IUserRepository userRepository,
  Lazy<IUser> currentUser
) : IQueryExecutor<DeletedEntry[], GetDeletedEntriesQuery>
{
  public bool DisableCache => true;

  public Task<DeletedEntry[]> Execute(GetDeletedEntriesQuery query)
  {
    return userRepository.GetDeletedEntries(currentUser.Value.Id!);
  }
}
