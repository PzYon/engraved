using Engraved.Api.Settings;
using Engraved.Core.Application;
using Microsoft.Extensions.Options;

namespace Engraved.Api.Authentication;

// The refresh token only ever travels in this cookie, never in a body or in JS, so that a reload
// can restore the session without Google while script on the page still cannot read the token.
// That only works because app and API are on the same site: SameSite=Strict keeps the browser
// from sending it along with requests that other sites trigger.
public class RefreshTokenCookie(
  AuthenticationConfig configuration,
  IDateService dateService
)
{
  public const string Name = "engraved_refresh_token";

  // Limited to the endpoints that need it, so that it is not sent along with every request.
  private const string Path = "/api/auth";

  public RefreshTokenCookie(
    IOptions<AuthenticationConfig> configuration,
    IDateService dateService
  )
    : this(configuration.Value, dateService) { }

  public static string? Read(HttpRequest request)
  {
    return request.Cookies.TryGetValue(Name, out var value) ? value : null;
  }

  public void Write(HttpResponse response, string refreshToken)
  {
    response.Cookies.Append(
      Name,
      refreshToken,
      CreateOptions(
        dateService.UtcNow.AddMinutes(configuration.RefreshTokenLifetimeMinutes)
      )
    );
  }

  public void Delete(HttpResponse response)
  {
    response.Cookies.Delete(Name, CreateOptions(null));
  }

  private static CookieOptions CreateOptions(DateTime? expires)
  {
    return new CookieOptions
    {
      HttpOnly = true,
      // browsers also accept secure cookies on http://localhost, so this holds for dev and e2e too
      Secure = true,
      SameSite = SameSiteMode.Strict,
      Path = Path,
      Expires = expires,
    };
  }
}
