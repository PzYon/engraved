using Engraved.Persistence.Mongo.DocumentTypes;
using MongoDB.Bson;
using MongoDB.Driver;

namespace Engraved.Persistence.Mongo;

public static class ScheduleFilters
{
  // Documents without any schedule are stored with an empty "Schedules" sub-document, so checking
  // for mere existence would match practically everything.
  public static FilterDefinition<TDocument> HasAnySchedule<TDocument>()
    where TDocument : IScheduledDocument
  {
    return Builders<TDocument>.Filter.And(
      Builders<TDocument>.Filter.Exists(nameof(IScheduledDocument.Schedules)),
      Builders<TDocument>.Filter.Ne(
        nameof(IScheduledDocument.Schedules),
        new BsonDocument()
      )
    );
  }
}
