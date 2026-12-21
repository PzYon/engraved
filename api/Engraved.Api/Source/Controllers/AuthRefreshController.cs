using Engraved.Api.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;

namespace Engraved.Api.Controllers;

[ApiController]
[Route("api/auth")]
[AllowAnonymous]
[EnableCors(CorsPolicies.RefreshTokenCookie)]
public class AuthRefreshController(
  RefreshHandler refreshHandler,
  RefreshTokenService refreshTokenService,
  RefreshTokenCookie refreshTokenCookie
) : ControllerBase
{
  [HttpPost("refresh")]
  public async Task<ActionResult<AuthResult>> Refresh()
  {
    AuthResult? result = await refreshHandler.Refresh(
      RefreshTokenCookie.Read(Request)
    );

    if (result == null)
    {
      // a dead token is of no use to anybody, so the browser need not keep sending it
      refreshTokenCookie.Delete(Response);
      return Unauthorized();
    }

    refreshTokenCookie.Write(Response, result.RefreshToken!);
    return result;
  }

  [HttpPost("revoke-refresh-tokens")]
  public async Task RevokeRefreshTokens()
  {
    await refreshTokenService.RevokeOtherTokens(
      RefreshTokenCookie.Read(Request)
    );
  }

  [HttpPost("sign-out")]
  public async Task<IActionResult> SignOutCurrentDevice()
  {
    await refreshTokenService.Revoke(RefreshTokenCookie.Read(Request));
    refreshTokenCookie.Delete(Response);
    return NoContent();
  }
}
