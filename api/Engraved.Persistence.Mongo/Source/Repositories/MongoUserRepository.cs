using System.Linq.Expressions;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo.DocumentTypes.Authentication;
using Engraved.Persistence.Mongo.DocumentTypes.Users;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.Driver.Linq;

namespace Engraved.Persistence.Mongo.Repositories;

// Plain user data access with no guards. Callers that must enforce ownership do so on top of this
// (see UserRestrictedUserRepository); internal consumers like PermissionsEnsurer use it directly
// because they legitimately operate on other users' records.
public class MongoUserRepository(MongoDatabaseClient mongoDatabaseClient)
  : IUserRepository
{
  private IMongoCollection<UserDocument> UsersCollection =>
    mongoDatabaseClient.UsersCollection;

  public async Task<IUser?> GetUser(string? nameOrId)
  {
    if (string.IsNullOrEmpty(nameOrId))
    {
      throw new ArgumentNullException(
        nameof(nameOrId),
        "Username or ID must be specified."
      );
    }

    var filterDefinition = ObjectId.TryParse(nameOrId, out ObjectId id)
      ? Builders<UserDocument>.Filter.Where(d => d.Id == id)
      : Builders<UserDocument>.Filter.Where(d => d.Name == nameOrId);

    UserDocument? document = await FindUsers(filterDefinition)
      .FirstOrDefaultAsync();

    return UserDocumentMapper.FromDocument(document);
  }

  public async Task<UpsertResult> UpsertUser(IUser user)
  {
    UserDocument document = UserDocumentMapper.ToDocument(user);

    IUser? existingUser = await GetUser(user.Name);
    if (existingUser != null && string.IsNullOrEmpty(user.Id))
    {
      throw new ArgumentException("ID must be specified for existing users.");
    }

    // Sets the fields rather than replacing the whole document, so that the scratchpad, the
    // deleted entries and the refresh tokens, which are only ever written by their own methods,
    // survive. Otherwise a user loaded before e.g. a scratchpad save and stored after it (e.g. when
    // the tags are updated) would undo that save.
    BsonDocument fields = document.ToBsonDocument();
    fields.Remove("_id");
    fields.Remove(nameof(UserDocument.Scratchpad));
    fields.Remove(nameof(UserDocument.DeletedEntries));
    fields.Remove(nameof(UserDocument.RefreshTokens));

    var update = new BsonDocument("$set", fields);
    if (document.Id != ObjectId.Empty)
    {
      update.Add("$setOnInsert", new BsonDocument("_id", document.Id));
    }

    UpdateResult updateResult = await UsersCollection.UpdateOneAsync(
      Builders<UserDocument>.Filter.Where(d => d.Name == user.Name),
      update,
      new UpdateOptions { IsUpsert = true }
    );

    return MongoUtil.CreateUpsertResult(user.Id, updateResult);
  }

  public async Task AddRefreshToken(string userId, RefreshToken token)
  {
    await UsersCollection.UpdateOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId),
      Builders<UserDocument>.Update.Push(
        d => d.RefreshTokens,
        UserDocumentMapper.ToDocument(token)
      )
    );
  }

  public async Task<bool> ReplaceRefreshToken(
    string userId,
    string replacedTokenHash,
    DateTime replacedTokenExpiresAt,
    RefreshToken newToken
  )
  {
    var hasReplacedToken = Builders<UserDocument>.Filter.And(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId),
      Builders<UserDocument>.Filter.ElemMatch(
        d => d.RefreshTokens,
        t => t.TokenHash == replacedTokenHash
      )
    );

    // Adding comes first and only if the replaced token still exists: this way, revoking tokens at
    // the same time either prevents the new token or removes it, but never misses it.
    UpdateResult addResult = await UsersCollection.UpdateOneAsync(
      hasReplacedToken,
      Builders<UserDocument>.Update.Push(
        d => d.RefreshTokens,
        UserDocumentMapper.ToDocument(newToken)
      )
    );

    if (addResult.MatchedCount == 0)
    {
      return false;
    }

    // Separate, because an array cannot be pushed to and have an element changed in one update.
    await UsersCollection.UpdateOneAsync(
      hasReplacedToken,
      Builders<UserDocument>.Update.Min(
        d => d.RefreshTokens.FirstMatchingElement().ExpiresAt,
        replacedTokenExpiresAt
      )
    );

    return true;
  }

  public Task RemoveRefreshToken(string userId, string tokenHash)
  {
    return RemoveRefreshTokens(userId, t => t.TokenHash == tokenHash);
  }

  public Task RemoveOtherRefreshTokens(string userId, string tokenHashToKeep)
  {
    return RemoveRefreshTokens(userId, t => t.TokenHash != tokenHashToKeep);
  }

  public Task RemoveExpiredRefreshTokens(string userId, DateTime now)
  {
    return RemoveRefreshTokens(userId, t => t.ExpiresAt <= now);
  }

  public async Task UpdateScratchpad(string userId, UserScratchpad scratchpad)
  {
    await UsersCollection.UpdateOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId),
      Builders<UserDocument>.Update.Set(
        d => d.Scratchpad,
        new UserScratchpadDocument { Content = scratchpad.Content }
      )
    );
  }

  public async Task AddDeletedEntries(
    string userId,
    DeletedEntry[] deletedEntries
  )
  {
    // Stored with the most recent one last, so that a negative slice drops the oldest ones.
    await UsersCollection.UpdateOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId),
      Builders<UserDocument>.Update.PushEach(
        d => d.DeletedEntries,
        deletedEntries
          .Select(DeletedEntryDocumentMapper.ToNewDocument)
          .Reverse(),
        slice: -DeletedEntry.MaxCountPerUser
      )
    );
  }

  public async Task<DeletedEntry[]> GetDeletedEntries(string userId)
  {
    List<DeletedEntryDocument>? documents = await UsersCollection
      .Find(MongoUtil.GetDocumentByIdFilter<UserDocument>(userId))
      .Project(d => d.DeletedEntries)
      .FirstOrDefaultAsync();

    return (documents ?? [])
      .Select(DeletedEntryDocumentMapper.FromDocument)
      .Reverse()
      .ToArray();
  }

  public async Task RemoveDeletedEntry(string userId, string deletedEntryId)
  {
    await UsersCollection.UpdateOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId),
      Builders<UserDocument>.Update.PullFilter(
        d => d.DeletedEntries,
        MongoUtil.GetDocumentByIdFilter<DeletedEntryDocument>(deletedEntryId)
      )
    );
  }

  public async Task ClearDeletedEntries(string userId)
  {
    await UsersCollection.UpdateOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId),
      Builders<UserDocument>.Update.Unset(d => d.DeletedEntries)
    );
  }

  public async Task<IUser[]> GetUsers(params string[] userIds)
  {
    if (userIds.Length == 0)
    {
      return [];
    }

    var users = await FindUsers(
        Builders<UserDocument>.Filter.Or(
          userIds
            .Distinct()
            .Select(MongoUtil.GetDocumentByIdFilter<UserDocument>)
        )
      )
      .ToListAsync();

    return users.Select(u => UserDocumentMapper.FromDocument(u)!).ToArray();
  }

  public async Task<IUser[]> GetAllUsers()
  {
    var users = await FindUsers(MongoUtil.GetAllDocumentsFilter<UserDocument>())
      .ToListAsync();

    return users.Select(u => UserDocumentMapper.FromDocument(u)!).ToArray();
  }

  public async Task DeleteUser(string userId)
  {
    await UsersCollection.DeleteOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId)
    );
  }

  private async Task RemoveRefreshTokens(
    string userId,
    Expression<Func<RefreshTokenDocument, bool>> predicate
  )
  {
    await UsersCollection.UpdateOneAsync(
      MongoUtil.GetDocumentByIdFilter<UserDocument>(userId),
      Builders<UserDocument>.Update.PullFilter(d => d.RefreshTokens, predicate)
    );
  }

  // Leaves out the deleted entries: users are loaded on every request, the deleted entries are only
  // needed on their own page.
  private IFindFluent<UserDocument, UserDocument> FindUsers(
    FilterDefinition<UserDocument> filter
  )
  {
    return UsersCollection
      .Find(filter)
      .Project<UserDocument>(
        Builders<UserDocument>.Projection.Exclude(d => d.DeletedEntries)
      );
  }
}
