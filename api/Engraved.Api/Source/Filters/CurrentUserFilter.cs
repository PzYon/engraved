using Engraved.Core.Application.CurrentUser;
using Engraved.Core.Application.Persistence;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Engraved.Api.Filters;

// Loads the current user before the action runs, so that accessing Lazy<IUser> does not block a
// thread while waiting for the database.
public class CurrentUserFilter(
  CurrentUserLoader currentUserLoader,
  ICurrentUserService currentUserService
) : IAsyncActionFilter
{
  public async Task OnActionExecutionAsync(
    ActionExecutingContext context,
    ActionExecutionDelegate next
  )
  {
    if (!string.IsNullOrEmpty(currentUserService.GetUserName()))
    {
      try
      {
        await currentUserLoader.Load();
      }
      catch (NotAllowedOperationException)
      {
        // The user does not exist (yet). Not every action needs one, and those that do will fail
        // with the same exception once they access it.
      }
    }

    await next();
  }
}
