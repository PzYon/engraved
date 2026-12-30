using System;
using System.Collections.Generic;
using Engraved.Api.Authentication.Google;
using Engraved.Api.Filters;
using Engraved.Core.Application.Commands;
using Engraved.Core.Application.Commands.Journals.Add;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Queries;
using Engraved.Core.Application.Queries.Journals.Get;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Logging;
using NUnit.Framework;

namespace Engraved.Api.Tests;

// Pins the exception-to-status-code mapping: without it, every failure surfaces as a 500,
// hiding validation errors (400), permission problems (403) and auth problems (401) from clients.
public class HttpExceptionFilterShould
{
  private FakeLogger _logger = null!;

  [SetUp]
  public void SetUp()
  {
    _logger = new FakeLogger();
  }

  [Test]
  public void Map_InvalidCommandException_To_400()
  {
    GetStatusCodeFor(
        new InvalidCommandException(new AddJournalCommand(), "invalid")
      )
      .Should()
      .Be(400);
  }

  [Test]
  public void Map_InvalidQueryException_To_400()
  {
    GetStatusCodeFor(
        new InvalidQueryException(new GetJournalQuery(), "invalid")
      )
      .Should()
      .Be(400);
  }

  [Test]
  public void Map_NotAllowedOperationException_To_403()
  {
    GetStatusCodeFor(new NotAllowedOperationException("not allowed"))
      .Should()
      .Be(403);
  }

  [Test]
  public void Map_TokenValidationException_To_401()
  {
    GetStatusCodeFor(new GoogleTokenValidationException("invalid token"))
      .Should()
      .Be(401);
  }

  [Test]
  public void Map_InvalidIdException_To_400()
  {
    GetStatusCodeFor(new InvalidIdException("garbage")).Should().Be(400);
  }

  [Test]
  public void Map_GenericException_To_500()
  {
    GetStatusCodeFor(new Exception("boom")).Should().Be(500);
  }

  [Test]
  public void LogUnexpectedException_And_HideItsMessage()
  {
    var exception = new Exception("boom");

    GetMessageFor(exception)
      .Should()
      .Be(HttpExceptionFilter.UnexpectedErrorMessage);

    _logger.LoggedExceptions.Should().Equal(exception);
  }

  [Test]
  public void KeepMessageOfExpectedException_And_NotLogIt()
  {
    GetMessageFor(new NotAllowedOperationException("not allowed"))
      .Should()
      .Be("not allowed");

    _logger.LoggedExceptions.Should().BeEmpty();
  }

  [Test]
  public void DoNothing_WithoutException()
  {
    ActionExecutedContext context = CreateContext(null);

    new HttpExceptionFilter(_logger).OnActionExecuted(context);

    context.Result.Should().BeNull();
  }

  private int? GetStatusCodeFor(Exception exception)
  {
    return GetResultFor(exception).StatusCode;
  }

  private string? GetMessageFor(Exception exception)
  {
    return ((ApiError)GetResultFor(exception).Value!).Message;
  }

  private ObjectResult GetResultFor(Exception exception)
  {
    ActionExecutedContext context = CreateContext(exception);

    new HttpExceptionFilter(_logger).OnActionExecuted(context);

    context.ExceptionHandled.Should().BeTrue();
    return (ObjectResult)context.Result!;
  }

  private static ActionExecutedContext CreateContext(Exception? exception)
  {
    var actionContext = new ActionContext(
      new DefaultHttpContext(),
      new RouteData(),
      new ActionDescriptor()
    );
    return new ActionExecutedContext(
      actionContext,
      new List<IFilterMetadata>(),
      new object()
    )
    {
      Exception = exception,
    };
  }

  private class FakeLogger : ILogger<HttpExceptionFilter>
  {
    public List<Exception?> LoggedExceptions { get; } = [];

    public IDisposable? BeginScope<TState>(TState state)
      where TState : notnull
    {
      return null;
    }

    public bool IsEnabled(LogLevel logLevel)
    {
      return true;
    }

    public void Log<TState>(
      LogLevel logLevel,
      EventId eventId,
      TState state,
      Exception? exception,
      Func<TState, Exception?, string> formatter
    )
    {
      LoggedExceptions.Add(exception);
    }
  }
}
