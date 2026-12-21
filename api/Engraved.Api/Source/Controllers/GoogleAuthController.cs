using Engraved.Api.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Cors;
using Microsoft.AspNetCore.Mvc;

namespace Engraved.Api.Controllers;

[ApiController]
[Route("api/auth/google")]
[AllowAnonymous]
[EnableCors(CorsPolicies.RefreshTokenCookie)]
public class GoogleAuthController(
  ILoginHandler loginHandler,
  RefreshTokenCookie refreshTokenCookie
) : Controller
{
  [HttpPost]
  public async Task<AuthResult> GoogleLogin(LoginPayload payload)
  {
    AuthResult result = await loginHandler.Login(payload.Token);
    refreshTokenCookie.Write(Response, result.RefreshToken!);
    return result;
  }
}
