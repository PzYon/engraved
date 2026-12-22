using System.Text.Json.Serialization;
using Engraved.Core.Domain.Users;

namespace Engraved.Api.Authentication;

public class AuthResult
{
  public string? JwtToken { get; set; }

  public DateTime ExpiresAt { get; set; }

  // Handed to the client as an httpOnly cookie only (see RefreshTokenCookie), never in the body.
  [JsonIgnore]
  public string? RefreshToken { get; set; }

  public IUser? User { get; set; }
}
