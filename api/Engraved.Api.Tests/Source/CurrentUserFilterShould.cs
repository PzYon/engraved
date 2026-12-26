using System.Collections.Generic;
using System.Threading.Tasks;
using Engraved.Api.Filters;
using Engraved.Core.Application.CurrentUser;
using Engraved.Core.Application.Persistence;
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
  [Test]
  public async Task LoadUser_BeforeActionRuns()
  {
    var service = new CountingCurrentUserService("me", true);

    var loadCountInAction = await Execute(service);

    loadCountInAction.Should().Be(1);
  }

  [Test]
  public async Task RunAction_WhenUserDoesNotExist()
  {
    var service = new CountingCurrentUserService("me", false);

    var loadCountInAction = await Execute(service);

    loadCountInAction.Should().Be(1);
  }

  [Test]
  public async Task NotLoadUser_ForAnonymousRequests()
  {
    var service = new CountingCurrentUserService(null, false);

    var loadCountInAction = await Execute(service);

    loadCountInAction.Should().Be(0);
  }

  // returns how often the user had been loaded when the action ran, null if it did not run
  private static async Task<int?> Execute(CountingCurrentUserService service)
  {
    var actionContext = new ActionContext(
      new DefaultHttpContext(),
      new RouteData(),
      new ActionDescriptor()
    );
    var filters = new List<IFilterMetadata>();
    int? loadCountInAction = null;

    await new CurrentUserFilter(
      new CurrentUserLoader(await Util.CreateMongoRepository(), service),
      service
    ).OnActionExecutionAsync(
      new ActionExecutingContext(
        actionContext,
        filters,
        new Dictionary<string, object?>(),
        new object()
      ),
      () =>
      {
        loadCountInAction = service.LoadCount;
        return Task.FromResult(
          new ActionExecutedContext(actionContext, filters, new object())
        );
      }
    );

    return loadCountInAction;
  }

  private class CountingCurrentUserService(string? userName, bool userExists)
    : ICurrentUserService
  {
    public int LoadCount { get; private set; }

    public string? GetUserName()
    {
      return userName;
    }

    public void SetUserName(string name) { }

    public Task<IUser> LoadUser()
    {
      LoadCount++;
      return userExists
        ? Task.FromResult<IUser>(new User { Name = userName! })
        : throw new NotAllowedOperationException("User does not exist.");
    }
  }
}
