using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Engraved.Api.Filters;
using Engraved.Core.Application.CurrentUser;
using Engraved.Core.Domain.Users;
using Engraved.TestUtils;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using NUnit.Framework;

namespace Engraved.Api.Tests;

public class CurrentUserFilterShould
{
  private MockCurrentUserService _currentUserService = null!;
  private CurrentUserLoader _loader = null!;
  private TestMongoRepository _repo = null!;

  [SetUp]
  public async Task SetUp()
  {
    _repo = await Util.CreateMongoRepository();
    _currentUserService = new MockCurrentUserService();
    _loader = new CurrentUserLoader(_repo, _currentUserService);
  }

  [Test]
  public async Task LoadUser_BeforeActionRuns()
  {
    await _repo.UpsertUser(new User { Id = TestIds.UserId, Name = "me" });
    _currentUserService.SetUserName("me");
    IUser? userInAction = null;

    await Execute(async () =>
    {
      // the user can only still be available if it was loaded before
      await _repo.DeleteUser(TestIds.UserId);
      userInAction = _loader.CreateLazy().Value;
    });

    userInAction!.Id.Should().Be(TestIds.UserId);
  }

  [TestCase("nobody")]
  [TestCase(null)]
  public async Task RunAction_WithoutUser(string? userName)
  {
    if (userName != null)
    {
      _currentUserService.SetUserName(userName);
    }

    var hasActionRun = false;

    await Execute(() =>
    {
      hasActionRun = true;
      return Task.CompletedTask;
    });

    hasActionRun.Should().BeTrue();
  }

  private async Task Execute(Func<Task> action)
  {
    var actionContext = new ActionContext(
      new DefaultHttpContext(),
      new RouteData(),
      new ActionDescriptor()
    );
    var filters = new List<IFilterMetadata>();

    await new CurrentUserFilter(
      _loader,
      _currentUserService
    ).OnActionExecutionAsync(
      new ActionExecutingContext(
        actionContext,
        filters,
        new Dictionary<string, object?>(),
        new object()
      ),
      async () =>
      {
        await action();
        return new ActionExecutedContext(actionContext, filters, new object());
      }
    );
  }
}
