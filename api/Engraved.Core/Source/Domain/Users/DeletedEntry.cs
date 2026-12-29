using Engraved.Core.Domain.Entries;

namespace Engraved.Core.Domain.Users;

// A record of a deleted entry, kept so that its user can look up what was deleted. Deliberately not
// a property of IUser: it is private and can be large, so it is neither loaded nor sent along with
// the user.
public class DeletedEntry
{
  // Only the latest ones are kept per user.
  public const int MaxCountPerUser = 30;

  // Identifies the record, not the entry.
  public string? Id { get; set; }

  public IEntry Entry { get; set; } = null!;

  public string JournalName { get; set; } = string.Empty;

  public DateTime DeletedOn { get; set; }
}
