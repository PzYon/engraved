using System.Security.Cryptography;
using System.Text;
using Engraved.Api.Settings;
using Engraved.Core.Application;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;
using Microsoft.Extensions.Options;

namespace Engraved.Api.Authentication;

public class RefreshTokenService(
  IUnrestrictedRepository unrestrictedRepository,
  AuthenticationConfig configuration,
  IDateService dateService
)
{
  public static readonly TimeSpan RotationGracePeriod = TimeSpan.FromSeconds(
    30
  );

  public RefreshTokenService(
    IUnrestrictedRepository unrestrictedRepository,
    IOptions<AuthenticationConfig> configuration,
    IDateService dateService
  )
    : this(unrestrictedRepository, configuration.Value, dateService) { }

  public async Task<string> Issue(IUser user)
  {
    (var secret, RefreshToken token) = CreateToken();

    await unrestrictedRepository.AddRefreshToken(user.Id!, token);
    await RemoveExpiredTokens(user);

    return Compose(user.Id!, secret);
  }

  public async Task<RotatedRefreshToken?> ValidateAndRotate(string refreshToken)
  {
    (IUser user, RefreshToken token)? found = await FindValid(refreshToken);
    if (found == null)
    {
      return null;
    }

    (IUser user, RefreshToken match) = found.Value;

    // All tabs share the token (it is a cookie), and each of them refreshes on its own. Should two
    // do so at about the same time, the second would present the token the first has just
    // replaced and be sent back to Google. So the replaced token lives on for a few seconds.
    DateTime graceEnd = dateService.UtcNow.Add(RotationGracePeriod);

    (var newSecret, RefreshToken newToken) = CreateToken();

    var isReplaced = await unrestrictedRepository.ReplaceRefreshToken(
      user.Id!,
      match.TokenHash,
      graceEnd,
      newToken
    );
    if (!isReplaced)
    {
      return null;
    }

    await RemoveExpiredTokens(user);

    return new RotatedRefreshToken(user, Compose(user.Id!, newSecret));
  }

  public async Task<bool> RevokeOtherTokens(string? refreshToken)
  {
    (IUser user, RefreshToken token)? found = await FindValid(refreshToken);
    if (found == null)
    {
      return false;
    }

    (IUser user, RefreshToken current) = found.Value;

    await unrestrictedRepository.RemoveOtherRefreshTokens(
      user.Id!,
      current.TokenHash
    );
    return true;
  }

  public async Task Revoke(string? refreshToken)
  {
    (IUser user, RefreshToken token)? found = await FindValid(refreshToken);
    if (found == null)
    {
      return;
    }

    (IUser user, RefreshToken current) = found.Value;

    await unrestrictedRepository.RemoveRefreshToken(
      user.Id!,
      current.TokenHash
    );
  }

  private async Task<(IUser user, RefreshToken token)?> FindValid(
    string? refreshToken
  )
  {
    if (
      string.IsNullOrEmpty(refreshToken)
      || !TryParse(refreshToken, out var userId, out var secret)
    )
    {
      return null;
    }

    IUser? user = await unrestrictedRepository.GetUser(userId);
    if (user == null)
    {
      return null;
    }

    var hash = Hash(secret);
    RefreshToken? token = user.RefreshTokens.FirstOrDefault(t =>
      t.TokenHash == hash
    );
    if (token == null || token.ExpiresAt <= dateService.UtcNow)
    {
      return null;
    }

    return (user, token);
  }

  private Task RemoveExpiredTokens(IUser user)
  {
    return unrestrictedRepository.RemoveExpiredRefreshTokens(
      user.Id!,
      dateService.UtcNow
    );
  }

  private (string secret, RefreshToken token) CreateToken()
  {
    var secret = RandomNumberGenerator.GetHexString(64);

    var token = new RefreshToken
    {
      TokenHash = Hash(secret),
      CreatedOn = dateService.UtcNow,
      ExpiresAt = dateService.UtcNow.AddMinutes(
        configuration.RefreshTokenLifetimeMinutes
      ),
    };

    return (secret, token);
  }

  private static string Compose(string userId, string secret)
  {
    return $"{userId}.{secret}";
  }

  private static bool TryParse(
    string token,
    out string userId,
    out string secret
  )
  {
    userId = string.Empty;
    secret = string.Empty;

    var separatorIndex = token.IndexOf('.');
    if (separatorIndex <= 0 || separatorIndex == token.Length - 1)
    {
      return false;
    }

    userId = token[..separatorIndex];
    secret = token[(separatorIndex + 1)..];
    return true;
  }

  private static string Hash(string token)
  {
    return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
  }
}

public record RotatedRefreshToken(IUser User, string Token);
