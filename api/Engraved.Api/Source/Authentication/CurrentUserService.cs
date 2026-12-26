using Engraved.Core.Application.CurrentUser;

namespace Engraved.Api.Authentication;

public class CurrentUserService(IHttpContextAccessor httpContextAccessor)
  : ICurrentUserService
{
  private const string Key = "AuthenticatedUserId";

  public string? GetUserName()
  {
    if (httpContextAccessor.HttpContext == null)
    {
      throw new InvalidOperationException("HttpContext is not set");
    }

    return httpContextAccessor.HttpContext.Items[Key] as string;
  }

  public void SetUserName(string userName)
  {
    if (httpContextAccessor.HttpContext == null)
    {
      throw new InvalidOperationException("HttpContext is not set");
    }

    httpContextAccessor.HttpContext.Items[Key] = userName;
  }
}
