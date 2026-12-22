using Engraved.Api.Authentication;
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
  RefreshTokenCookie refreshTokenCookie
) : Controller
{
  [HttpPost]
  public async Task<AuthResult> LoginForTests()
  {
    AuthResult result = await loginHandler.LoginForTests(
      currentUserService.GetUserName()
    );
    refreshTokenCookie.Write(Response, result.RefreshToken!);
    return result;
  }
}
