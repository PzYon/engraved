using Engraved.Core.Domain.Users;

namespace Engraved.Core.Application.Persistence.Repositories;

// The unrestricted seam: full persistence access with NO permission or user scoping applied,
// including the inherently-unrestricted maintenance operations (keep-alive, global counts). Resolves
// to the raw UnrestrictedMongoRepository. Inject this only where there is deliberately no current
// user to scope to: the notification job (runs across all users), authentication/login (runs before
// a user context exists) and health endpoints.
//
// It is a distinct, greppable type - not the user-restricted role registrations that
// IUserRepository/IJournalRepository/IEntryRepository resolve to - so unrestricted access is always
// a conscious choice and can never be obtained by accident.
public interface IUnrestrictedRepository
  : IUserRepository,
    IJournalRepository,
    IEntryRepository,
    IMaintenanceRepository,
    IAdminRepository
{
  // Each of these changes nothing but the affected refresh tokens, so that several devices can sign
  // in, refresh and sign out at the same time. Only authentication needs them, hence they are not
  // part of IUserRepository.
  Task AddRefreshToken(string userId, RefreshToken token);

  // Adds the new token and lets the replaced one expire at the given time, unless it expires earlier
  // anyway. Returns false and adds nothing if the token to replace does not exist (anymore), e.g.
  // because it was revoked in the meantime.
  Task<bool> ReplaceRefreshToken(
    string userId,
    string replacedTokenHash,
    DateTime replacedTokenExpiresAt,
    RefreshToken newToken
  );

  Task RemoveRefreshToken(string userId, string tokenHash);

  Task RemoveOtherRefreshTokens(string userId, string tokenHashToKeep);

  Task RemoveExpiredRefreshTokens(string userId, DateTime now);

  // Write nothing but the notification fields of the user's schedule, so that they do not undo what
  // was changed since the journal or entry was loaded. Do nothing if the schedule no longer has the
  // given occurrence, i.e. if it was changed or removed in the meantime.
  Task MarkJournalAsNotified(
    string journalId,
    string userId,
    DateTime occurrence,
    DateTime notifiedOn,
    string? notificationId
  );

  Task MarkEntryAsNotified(
    string entryId,
    string userId,
    DateTime occurrence,
    DateTime notifiedOn,
    string? notificationId
  );
}
