namespace Engraved.Core.Application.Commands.Users.RemoveDeletedEntry;

public class RemoveDeletedEntryCommand : ICommand
{
  public string DeletedEntryId { get; set; } = null!;
}
