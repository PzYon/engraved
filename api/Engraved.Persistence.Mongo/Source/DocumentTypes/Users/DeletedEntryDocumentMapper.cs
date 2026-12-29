using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo.DocumentTypes.Entries;
using MongoDB.Bson;

namespace Engraved.Persistence.Mongo.DocumentTypes.Users;

public static class DeletedEntryDocumentMapper
{
  public static DeletedEntryDocument ToNewDocument(DeletedEntry deletedEntry)
  {
    EntryDocument entry = EntryDocumentMapper.ToDocument(deletedEntry.Entry);

    // not mapped by the EntryDocumentMapper, as the ID of a stored entry never changes
    if (!string.IsNullOrEmpty(deletedEntry.Entry.Id))
    {
      entry.Id = ObjectId.Parse(deletedEntry.Entry.Id);
    }

    return new DeletedEntryDocument
    {
      Id = ObjectId.GenerateNewId(),
      Entry = entry,
      JournalName = deletedEntry.JournalName,
      DeletedOn = deletedEntry.DeletedOn,
    };
  }

  public static DeletedEntry FromDocument(DeletedEntryDocument document)
  {
    return new DeletedEntry
    {
      Id = document.Id.ToString(),
      Entry = EntryDocumentMapper.FromDocument(document.Entry),
      JournalName = document.JournalName,
      DeletedOn = document.DeletedOn,
    };
  }
}
