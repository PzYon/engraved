using Engraved.Core.Application;
using Engraved.Core.Application.Commands;
using Engraved.Core.Application.Commands.Users.AddJournalToFavorites;
using Engraved.Core.Application.Commands.Users.CleanupTags;
using Engraved.Core.Application.Commands.Users.ClearDeletedEntries;
using Engraved.Core.Application.Commands.Users.RemoveDeletedEntry;
using Engraved.Core.Application.Commands.Users.RemoveJournalFromFavorites;
using Engraved.Core.Application.Commands.Users.SaveScratchpad;
using Engraved.Core.Application.Commands.Users.UpdateTags;
using Engraved.Core.Application.Queries.Export;
using Engraved.Core.Application.Queries.Users.GetDeletedEntries;
using Engraved.Core.Application.Queries.Users.GetScratchpad;
using Engraved.Core.Domain.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Engraved.Api.Controllers;

[ApiController]
[Route("api/user")]
[Authorize]
public class UserController(Lazy<IUser> currentUser, Dispatcher dispatcher)
  : Controller
{
  [HttpGet]
  public IUser GetCurrentUser()
  {
    return currentUser.Value;
  }

  [HttpPatch]
  [Route("tags")]
  public async Task<CommandResult> UpdateTags(UpdateUserTagsCommand command)
  {
    return await dispatcher.Command(command);
  }

  [HttpPost]
  [Route("tags/cleanup")]
  public async Task<CommandResult> CleanupTags(CleanupTagsCommand command)
  {
    return await dispatcher.Command(command);
  }

  [HttpPatch]
  [Route("favorites/{journalId}")]
  public async Task<CommandResult> AddJournalToFavorites(string journalId)
  {
    var command = new AddJournalToFavoritesCommand { JournalId = journalId };

    return await dispatcher.Command(command);
  }

  [HttpDelete]
  [Route("favorites/{journalId}")]
  public async Task<CommandResult> RemoveJournalFromFavorites(string journalId)
  {
    var command = new RemoveJournalFromFavoritesCommand
    {
      JournalId = journalId,
    };

    return await dispatcher.Command(command);
  }

  [HttpGet]
  [Route("scratchpad")]
  public async Task<UserScratchpad?> GetScratchpad()
  {
    return await dispatcher.Query<UserScratchpad?, GetScratchpadQuery>(
      new GetScratchpadQuery()
    );
  }

  [HttpPut]
  [Route("scratchpad")]
  public async Task<CommandResult> SaveScratchpad(SaveScratchpadCommand command)
  {
    return await dispatcher.Command(command);
  }

  [HttpGet]
  [Route("deleted-entries")]
  public async Task<DeletedEntry[]> GetDeletedEntries()
  {
    return await dispatcher.Query<DeletedEntry[], GetDeletedEntriesQuery>(
      new GetDeletedEntriesQuery()
    );
  }

  [HttpDelete]
  [Route("deleted-entries/{deletedEntryId}")]
  public async Task<CommandResult> RemoveDeletedEntry(string deletedEntryId)
  {
    var command = new RemoveDeletedEntryCommand
    {
      DeletedEntryId = deletedEntryId,
    };

    return await dispatcher.Command(command);
  }

  [HttpDelete]
  [Route("deleted-entries")]
  public async Task<CommandResult> ClearDeletedEntries()
  {
    return await dispatcher.Command(new ClearDeletedEntriesCommand());
  }

  [HttpGet]
  [Route("export-data")]
  public async Task<ExportedDataResult> Export()
  {
    return await dispatcher.Query<ExportedDataResult, ExportDataQuery>(
      new ExportDataQuery()
    );
  }
}
