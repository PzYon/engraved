using Engraved.Api.Settings;
using Engraved.Core.Application;
using Microsoft.Extensions.Options;

namespace Engraved.Api.Authentication;

// In e2e mode requests are authenticated with basic auth, which takes the user name as the token
// (see BasicAuthenticationHandler). Handing out exactly that keeps login and refresh - and with
// them the refresh-token cookie - the same as in production.
public class E2ETestsAccessTokenFactory(
  IOptions<AuthenticationConfig> configuration,
  IDateService dateService
) : JwtTokenFactory(configuration, dateService)
{
  public override string CreateAccessToken(string userName, DateTime expiresAt)
  {
    return userName;
  }
}
