namespace Engraved.Api.Settings;

public class AuthenticationConfig
{
  public string? GoogleClientId { get; set; }
  public string? JwtSecret { get; set; }
  public string? TokenIssuer { get; set; }
  public string? TokenAudience { get; set; }

  // Defaults, as appsettings.json is not found when the API is started from another directory
  // (as the e2e tests in CI do), and a lifetime of 0 would make every token expire right away.
  public int AccessTokenLifetimeMinutes { get; set; } = 15;
  public int RefreshTokenLifetimeMinutes { get; set; } = 1440;
}
