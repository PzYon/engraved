using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo.DocumentTypes.Users;
using MongoDB.Bson;
using MongoDB.Driver;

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

    // Sets the fields rather than replacing the whole document, so that the scratchpad and the
    // deleted entries, which are only ever written by their own methods, survive. Otherwise a user
    // loaded before e.g. a scratchpad save and stored after it (e.g. when a refresh token is rotated)
    // would undo that save.
    BsonDocument fields = document.ToBsonDocument();
    fields.Remove("_id");
    fields.Remove(nameof(UserDocument.Scratchpad));
    fields.Remove(nameof(UserDocument.DeletedEntries));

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
