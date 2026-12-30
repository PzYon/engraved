using Engraved.Api.Authentication;
using Engraved.Core.Application.Commands;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Queries;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Engraved.Api.Filters;

public class HttpExceptionFilter(ILogger<HttpExceptionFilter> logger)
  : IActionFilter
{
  public const string UnexpectedErrorMessage = "An unexpected error occurred.";

  public void OnActionExecuting(ActionExecutingContext context) { }

  public void OnActionExecuted(ActionExecutedContext context)
  {
    if (context.Exception == null)
    {
      return;
    }

    var statusCode = GetStatusCode(context.Exception);
    var message = context.Exception.Message;

    if (statusCode == StatusCodes.Status500InternalServerError)
    {
      // Marking the exception as handled below keeps ASP.NET from logging it, and its message is
      // not meant for clients.
      logger.LogError(
        context.Exception,
        "Unexpected error in {Action}",
        context.ActionDescriptor.DisplayName
      );
      message = UnexpectedErrorMessage;
    }

    context.Result = new ObjectResult(new ApiError { Message = message })
    {
      StatusCode = statusCode,
    };

    context.ExceptionHandled = true;
  }

  private static int GetStatusCode(Exception exception)
  {
    return exception switch
    {
      ITokenValidationException => StatusCodes.Status401Unauthorized,
      NotAllowedOperationException => StatusCodes.Status403Forbidden,
      InvalidCommandException or InvalidQueryException or InvalidIdException =>
        StatusCodes.Status400BadRequest,
      _ => StatusCodes.Status500InternalServerError,
    };
  }
}
