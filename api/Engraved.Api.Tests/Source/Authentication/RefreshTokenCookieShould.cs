using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using Engraved.Api.Authentication;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Users;
using Engraved.TestUtils;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using NUnit.Framework;

namespace Engraved.Api.Tests.Authentication;

// Pins how the refresh token travels: only as an httpOnly, same-site cookie scoped to the auth
// endpoints, and only to origins that are explicitly allowed to send credentials.
public class RefreshTokenCookieShould
{
  private const string JwtSecret =
    "refresh-cookie-test-secret-long-enough-to-be-valid-01";
  private const string AllowedOrigin = "https://app.engraved.test";

  private WebApplicationFactory<Program> _factory = null!;
  private HttpClient _client = null!;
  private IUser _user = null!;

  [SetUp]
  public async Task SetUp()
  {
    _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(
      builder =>
      {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration(
          (_, config) =>
          {
            config.AddInMemoryCollection(
              new Dictionary<string, string?>
              {
                ["ConnectionStrings:engraved_db"] = Util.ConnectionString,
                ["Authentication:JwtSecret"] = JwtSecret,
                ["Cors:AllowedOrigins:0"] = AllowedOrigin,
              }
            );
          }
        );

        builder.ConfigureServices(services =>
          services.RemoveAll<IHostedService>()
        );
      }
    );

    // cookies are passed by hand, so that each test controls exactly what is sent
    _client = _factory.CreateClient(
      new WebApplicationFactoryClientOptions { HandleCookies = false }
    );

    var repo = _factory.Services.GetRequiredService<IUnrestrictedRepository>();
    _user = new User
    {
      Name = $"cookie-{Guid.NewGuid()}@tests",
      LastLoginDate = DateTime.UtcNow,
    };
    _user.Id = (await repo.UpsertUser(_user)).EntityId;
  }

  [TearDown]
  public void TearDown()
  {
    _client.Dispose();
    _factory.Dispose();
  }

  [Test]
  public async Task Refresh_With_Cookie_And_Rotate_It()
  {
    var refreshToken = await IssueRefreshToken();

    HttpResponseMessage response = await Post(
      "/api/auth/refresh",
      refreshToken
    );

    response.StatusCode.Should().Be(HttpStatusCode.OK);

    JsonElement body = await response.Content.ReadFromJsonAsync<JsonElement>();
    body.GetProperty("jwtToken").GetString().Should().NotBeNullOrEmpty();
    body.TryGetProperty("refreshToken", out _).Should().BeFalse();

    var setCookie = GetSetCookie(response);
    setCookie.Should().StartWith($"{RefreshTokenCookie.Name}=");
    setCookie.Should().NotContain(refreshToken, "the token must be rotated");
    setCookie.Should().ContainEquivalentOf("httponly");
    setCookie.Should().ContainEquivalentOf("secure");
    setCookie.Should().ContainEquivalentOf("samesite=strict");
    setCookie.Should().ContainEquivalentOf("path=/api/auth");
    setCookie.Should().ContainEquivalentOf("expires=");
  }

  [Test]
  public async Task Not_Accept_The_Token_From_The_Body()
  {
    var refreshToken = await IssueRefreshToken();

    HttpResponseMessage response = await _client.PostAsJsonAsync(
      "/api/auth/refresh",
      new { refreshToken }
    );

    response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
  }

  [Test]
  public async Task Reject_Missing_Or_Unknown_Cookie_And_Delete_It()
  {
    HttpResponseMessage missing = await Post("/api/auth/refresh", null);
    missing.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

    HttpResponseMessage unknown = await Post(
      "/api/auth/refresh",
      "unknown.token"
    );
    unknown.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    GetSetCookie(unknown)
      .Should()
      .ContainEquivalentOf("expires=Thu, 01 Jan 1970");
  }

  [Test]
  public async Task SignOut_Revokes_The_Token_And_Deletes_The_Cookie()
  {
    var refreshToken = await IssueRefreshToken();

    HttpResponseMessage signOut = await Post(
      "/api/auth/sign-out",
      refreshToken
    );

    signOut.StatusCode.Should().Be(HttpStatusCode.NoContent);
    GetSetCookie(signOut)
      .Should()
      .ContainEquivalentOf("expires=Thu, 01 Jan 1970");

    (await Post("/api/auth/refresh", refreshToken))
      .StatusCode.Should()
      .Be(HttpStatusCode.Unauthorized);
  }

  [Test]
  public async Task RevokeOtherTokens_Using_The_Cookie()
  {
    var other = await IssueRefreshToken();
    var current = await IssueRefreshToken();

    (await Post("/api/auth/revoke-refresh-tokens", current))
      .StatusCode.Should()
      .Be(HttpStatusCode.OK);

    (await Post("/api/auth/refresh", other))
      .StatusCode.Should()
      .Be(HttpStatusCode.Unauthorized);
    (await Post("/api/auth/refresh", current))
      .StatusCode.Should()
      .Be(HttpStatusCode.OK);
  }

  [Test]
  public async Task Not_Be_Issued_For_An_AccessToken_Outside_Of_E2ETests()
  {
    using var request = new HttpRequestMessage(
      HttpMethod.Post,
      "/api/auth/e2e"
    );
    request.Headers.Authorization = new AuthenticationHeaderValue(
      "Bearer",
      CreateAccessToken()
    );

    HttpResponseMessage response = await _client.SendAsync(request);

    response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    response.Headers.Contains("Set-Cookie").Should().BeFalse();

    var repo = _factory.Services.GetRequiredService<IUnrestrictedRepository>();
    (await repo.GetUser(_user.Id!))!.RefreshTokens.Should().BeEmpty();
  }

  [TestCase("/api/auth/refresh", AllowedOrigin)]
  [TestCase("/api/auth/refresh", "http://localhost:3000")]
  [TestCase("/api/auth/google", AllowedOrigin)]
  [TestCase("/api/auth/sign-out", AllowedOrigin)]
  public async Task Allow_Credentials_For_App_Origins(string url, string origin)
  {
    HttpResponseMessage response = await Preflight(url, origin);

    response
      .Headers.GetValues("Access-Control-Allow-Origin")
      .Should()
      .Equal(origin);
    response
      .Headers.GetValues("Access-Control-Allow-Credentials")
      .Should()
      .Equal("true");
  }

  [Test]
  public async Task Not_Allow_Credentials_For_Other_Origins()
  {
    HttpResponseMessage response = await Preflight(
      "/api/auth/refresh",
      "https://evil.test"
    );

    response.Headers.Contains("Access-Control-Allow-Origin").Should().BeFalse();
    response
      .Headers.Contains("Access-Control-Allow-Credentials")
      .Should()
      .BeFalse();
  }

  [Test]
  public async Task Keep_Other_Endpoints_Open_Without_Credentials()
  {
    HttpResponseMessage response = await Preflight(
      "/api/journals",
      "https://anywhere.test"
    );

    response
      .Headers.GetValues("Access-Control-Allow-Origin")
      .Should()
      .Equal("*");
    response
      .Headers.Contains("Access-Control-Allow-Credentials")
      .Should()
      .BeFalse();
  }

  [TestCase("/api/auth/refresh", AllowedOrigin)]
  [TestCase("/api/journals", "https://anywhere.test")]
  public async Task Let_Browsers_Cache_Preflights(string url, string origin)
  {
    HttpResponseMessage response = await Preflight(url, origin);

    response.Headers.GetValues("Access-Control-Max-Age").Should().Equal("7200");
  }

  private async Task<string> IssueRefreshToken()
  {
    using IServiceScope scope = _factory.Services.CreateScope();
    return await scope
      .ServiceProvider.GetRequiredService<RefreshTokenService>()
      .Issue(_user);
  }

  private string CreateAccessToken()
  {
    using IServiceScope scope = _factory.Services.CreateScope();
    return scope
      .ServiceProvider.GetRequiredService<JwtTokenFactory>()
      .CreateAccessToken(_user.Name, DateTime.UtcNow.AddMinutes(5));
  }

  private async Task<HttpResponseMessage> Post(string url, string? refreshToken)
  {
    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    if (refreshToken != null)
    {
      request.Headers.Add(
        "Cookie",
        $"{RefreshTokenCookie.Name}={refreshToken}"
      );
    }

    return await _client.SendAsync(request);
  }

  private async Task<HttpResponseMessage> Preflight(string url, string origin)
  {
    using var request = new HttpRequestMessage(HttpMethod.Options, url);
    request.Headers.Add("Origin", origin);
    request.Headers.Add("Access-Control-Request-Method", "POST");
    request.Headers.Add("Access-Control-Request-Headers", "content-type");

    return await _client.SendAsync(request);
  }

  private static string GetSetCookie(HttpResponseMessage response)
  {
    return response
      .Headers.GetValues("Set-Cookie")
      .Single(c => c.StartsWith(RefreshTokenCookie.Name));
  }
}
