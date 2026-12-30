using System;
using System.Linq;
using System.Threading.Tasks;
using Engraved.Api.Authentication;
using Engraved.Api.Settings;
using Engraved.Core.Application;
using Engraved.Core.Domain.Users;
using Engraved.TestUtils;
using FluentAssertions;
using NUnit.Framework;

namespace Engraved.Api.Tests.Authentication;

public class RefreshTokenService_ConcurrentWrites_Should
{
  private const string UserId = TestIds.UserId;
  private const string UserName = "me@tests";

  private readonly AuthenticationConfig _config = new()
  {
    JwtSecret = "cfadd57e-990a-4e95-9141-aa2493417126",
    TokenAudience = "http://au.dien.ce",
    TokenIssuer = "http://is.su.er",
    AccessTokenLifetimeMinutes = 15,
    RefreshTokenLifetimeMinutes = 1440,
  };

  private FakeDateService _dateService = null!;
  private InterleavingMongoRepository _repository = null!;
  private RefreshTokenService _service = null!;
  private IUser _user = null!;

  [SetUp]
  public async Task SetUp()
  {
    _repository = await Util.CreateInterleavingMongoRepository();
    _dateService = new FakeDateService();
    _service = new RefreshTokenService(_repository, _config, _dateService);

    _user = new User
    {
      Id = UserId,
      Name = UserName,
      FavoriteJournalIds = ["60703c3b000000000000000a"],
    };
    await _repository.UpsertUser(_user);
  }

  [Test]
  public async Task KeepTheTokensOfBothDevices_When_RefreshingAtTheSameTime()
  {
    var phone = await _service.Issue(_user);
    var laptop = await _service.Issue(_user);
    string? newLaptop = null;
    _repository.AfterNextLoadOf(UserId, async () =>
      newLaptop = await Rotate(laptop)
    );

    var newPhone = await Rotate(phone);

    await AssertIsValid(newPhone);
    await AssertIsValid(newLaptop);
  }

  [Test]
  public async Task KeepTheTokensOfAllDevices_When_RefreshingInParallel()
  {
    var tokens = await Task.WhenAll(
      Enumerable.Range(0, 20).Select(_ => _service.Issue(_user))
    );

    var newTokens = await Task.WhenAll(tokens.Select(Rotate));

    foreach (var newToken in newTokens)
    {
      await AssertIsValid(newToken);
    }
  }

  [Test]
  public async Task KeepTheNewToken_When_UserLoadedBeforeTheRefresh_IsSavedAfterIt()
  {
    var token = await _service.Issue(_user);
    IUser loadedBeforeRefresh = (await _repository.GetUser(UserId))!;
    var newToken = await Rotate(token);

    loadedBeforeRefresh.Tags.Add(new UserTag { Id = "tag", Label = "Tag" });
    await _repository.UpsertUser(loadedBeforeRefresh);

    await AssertIsValid(newToken);
    (await _repository.GetUser(UserId))!.Tags.Should().ContainSingle();
  }

  [Test]
  public async Task KeepChangesOfTheUser_When_SavedDuringTheRefresh()
  {
    var token = await _service.Issue(_user);
    _repository.AfterNextLoadOf(UserId, async () =>
    {
      IUser user = (await _repository.GetUser(UserId))!;
      user.Tags.Add(new UserTag { Id = "tag", Label = "Tag" });
      await _repository.UpsertUser(user);
    });

    await AssertIsValid(await Rotate(token));

    (await _repository.GetUser(UserId))!.Tags.Should().ContainSingle();
  }

  [Test]
  public async Task KeepTheTokensOfBothDevices_When_LoggingInDuringARefresh()
  {
    var laptop = await _service.Issue(_user);
    string? newLaptop = null;
    _repository.AfterNextLoadOf(UserName, async () =>
      newLaptop = await Rotate(laptop)
    );

    AuthResult login = await CreateLoginHandler().Login("google-token");

    await AssertIsValid(login.RefreshToken);
    await AssertIsValid(newLaptop);
  }

  [Test]
  public async Task NotIssueANewToken_When_RevokedDuringTheRefresh()
  {
    var token = await _service.Issue(_user);
    _repository.AfterNextLoadOf(UserId, () => _service.Revoke(token));

    (await Rotate(token)).Should().BeNull();

    (await _repository.GetUser(UserId))!.RefreshTokens.Should().BeEmpty();
  }

  [Test]
  public async Task KeepOnlyTheCurrentToken_When_LoggingInWhileRevokingTheOthers()
  {
    var current = await _service.Issue(_user);
    var other = await _service.Issue(_user);
    _repository.AfterNextLoadOf(UserId, () => _service.Issue(_user));

    await _service.RevokeOtherTokens(current);

    await AssertIsValid(current);
    (await Rotate(other)).Should().BeNull();
    (await _repository.GetUser(UserId))!
      .RefreshTokens.Should()
      .HaveCount(2, "that is the current one and what it was replaced with");
  }

  [Test]
  public async Task RemoveExpiredTokens_When_IssuingOrRotating()
  {
    await _service.Issue(_user);
    _dateService.UtcNow = _dateService.UtcNow.AddMinutes(
      _config.RefreshTokenLifetimeMinutes
    );

    var token = await _service.Issue(_user);
    (await _repository.GetUser(UserId))!.RefreshTokens.Should().HaveCount(1);

    var newToken = await Rotate(token);
    _dateService.UtcNow = _dateService.UtcNow.Add(
      RefreshTokenService.RotationGracePeriod
    );
    await Rotate(newToken!);
    (await _repository.GetUser(UserId))!
      .RefreshTokens.Should()
      .HaveCount(2, "only the first one is past its grace period");
  }

  private async Task<string?> Rotate(string token)
  {
    return (await _service.ValidateAndRotate(token))?.Token;
  }

  private async Task AssertIsValid(string? token)
  {
    token.Should().NotBeNull();
    (await _service.ValidateAndRotate(token!)).Should().NotBeNull();
  }

  private LoginHandler CreateLoginHandler()
  {
    return new LoginHandler(
      new FakeGoogleTokenValidator("https://im.age.url", UserName, "Me"),
      _repository,
      _dateService,
      new JwtTokenFactory(_config, _dateService),
      _service
    );
  }
}
