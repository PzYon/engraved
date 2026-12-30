using Engraved.Api.Authentication;
using Engraved.Api.Settings;
using Engraved.Core.Application.CurrentUser;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;

namespace Engraved.Api.Controllers;

[ApiController]
[Route("api/auth/e2e")]
[Authorize]
[EnableCors(CorsPolicies.RefreshTokenCookie)]
public class E2ETestsAuthController(
  ILoginHandler loginHandler,
  ICurrentUserService currentUserService,
  RefreshTokenCookie refreshTokenCookie,
  E2ETestMode testMode
) : Controller
{
  [HttpPost]
  public async Task<ActionResult<AuthResult>> LoginForTests()
  {
    // Otherwise anyone holding a short-lived access token could exchange it for a refresh token.
    if (!testMode.IsEnabled)
    {
      return NotFound();
    }

    AuthResult result = await loginHandler.LoginForTests(
      currentUserService.GetUserName()
    );
    refreshTokenCookie.Write(Response, result.RefreshToken!);
    return result;
  }
}
