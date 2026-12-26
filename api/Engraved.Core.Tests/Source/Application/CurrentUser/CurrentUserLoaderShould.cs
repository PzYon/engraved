using System;
using System.Threading.Tasks;
using Engraved.Core.Application.CurrentUser;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Domain.Users;
using Engraved.TestUtils;
using FluentAssertions;
using NUnit.Framework;

namespace Engraved.Core.Tests.Application.CurrentUser;

public class CurrentUserLoaderShould
{
  private MockCurrentUserService _currentUserService = null!;
  private CurrentUserLoader _loader = null!;
  private TestMongoRepository _repo = null!;

  [SetUp]
  public async Task SetUp()
  {
    _repo = await Util.CreateMongoRepository();
    await _repo.UpsertUser(
      new User
      {
        Id = TestIds.UserId,
        Name = "me",
        DisplayName = "Stored",
      }
    );

    _currentUserService = new MockCurrentUserService();
    _loader = new CurrentUserLoader(_repo, _currentUserService);
  }

  [Test]
  public async Task ProvideAlreadyLoadedUser_ThroughLazy()
  {
    _currentUserService.SetUserName("me");
    Lazy<IUser> lazy = _loader.CreateLazy();

    IUser user = await _loader.Load();

    user.DisplayName.Should().Be("Stored");
    lazy.Value.Should().BeSameAs(user);
  }

  [Test]
  public void LoadUser_ThroughLazy_WhenNotLoadedBefore()
  {
    _currentUserService.SetUserName("me");

    _loader.CreateLazy().Value.DisplayName.Should().Be("Stored");
  }

  [Test]
  public void Throw_WhenUserDoesNotExist()
  {
    _currentUserService.SetUserName("nobody");

    Assert.ThrowsAsync<NotAllowedOperationException>(() => _loader.Load());
  }

  [Test]
  public async Task LoadUser_AfterEarlierFailure()
  {
    Assert.ThrowsAsync<NotAllowedOperationException>(() => _loader.Load());

    _currentUserService.SetUserName("me");

    (await _loader.Load()).DisplayName.Should().Be("Stored");
  }
}
