using Engraved.Core.Domain.Journals;

namespace Engraved.Core.Application.Persistence;

public static class JournalTypeExtensions
{
  // Scraps are notes that get revisited and edited over time, so the most recently edited one
  // should surface first. Other journal types show a value/measurement history, where the
  // entry's own DateTime (not when it was last edited) is what matters for ordering.
  public static SortEntriesBy GetEntriesSortOrder(this JournalType journalType)
  {
    return journalType == JournalType.Scraps
      ? SortEntriesBy.EditedOn
      : SortEntriesBy.DateTime;
  }
}
