using Engraved.Persistence.Mongo.DocumentTypes.Entries;
using MongoDB.Bson;

namespace Engraved.Persistence.Mongo.DocumentTypes.Users;

public class DeletedEntryDocument
{
  public ObjectId Id { get; set; }

  public EntryDocument Entry { get; set; } = null!;

  public string JournalName { get; set; } = string.Empty;

  public DateTime DeletedOn { get; set; }
}
