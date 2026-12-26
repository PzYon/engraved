using Engraved.Core.Application.Persistence;
using Engraved.Core.Domain;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Permissions;
using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo.Repositories;

namespace Engraved.Persistence.Mongo.Scoping;

// Write-guard mechanism shared by the user-restricted repository decorators: load the journal
// without scoping, then apply the permission rule in memory via JournalAccessPolicy. Reads
// (UserReadScope) and writes (here) therefore enforce one shared rule (JournalAccessPolicy /
// JournalAccessFilter).
public class JournalWriteGuard(
  MongoJournalRepository journalRepository,
  Lazy<IUser> currentUser
)
{
  public async Task EnsureUserHasWritePermission(string? journalId)
  {
    IJournal? journal = string.IsNullOrEmpty(journalId)
      ? null
      : await journalRepository.GetJournalUnscoped(journalId);

    EnsureUserHasWritePermission(journal);
  }

  // For callers that already hold the journal. It must be the one stored in the database: checking a
  // client-provided journal would let the client grant itself the permission.
  public void EnsureUserHasWritePermission(IJournal? storedJournal)
  {
    if (
      !JournalAccessPolicy.HasAccess(
        storedJournal,
        currentUser.Value.Id,
        PermissionKind.Write
      )
    )
    {
      throw new NotAllowedOperationException(
        "Journal doesn't exist or you do not have permissions."
      );
    }
  }

  public void EnsureUserId(IUserOwned entity)
  {
    if (string.IsNullOrEmpty(entity.UserId))
    {
      entity.UserId = currentUser.Value.Id;
    }

    EnsureEntityBelongsToUser(entity.UserId);
  }

  public void EnsureEntityBelongsToUser(string? entityUserId)
  {
    if (entityUserId != currentUser.Value.Id)
    {
      throw new NotAllowedOperationException(
        "Entity does not belong to current user."
      );
    }
  }
}
