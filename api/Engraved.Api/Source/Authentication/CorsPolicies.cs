namespace Engraved.Api.Authentication;

public static class CorsPolicies
{
  // For the endpoints that read or write the refresh-token cookie. Credentialed CORS requests
  // need an explicit list of origins; everything else stays open, as it is authenticated with a
  // bearer token that a foreign origin does not have.
  public const string RefreshTokenCookie = "RefreshTokenCookie";
}
