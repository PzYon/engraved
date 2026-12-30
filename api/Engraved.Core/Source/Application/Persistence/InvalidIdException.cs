namespace Engraved.Core.Application.Persistence;

public class InvalidIdException(string id)
  : Exception($"\"{id}\" is not a valid ID.");
