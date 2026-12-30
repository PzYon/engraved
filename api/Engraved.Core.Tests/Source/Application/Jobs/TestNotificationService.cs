using System;
using System.Threading.Tasks;
using Engraved.Core.Domain.Notifications;

namespace Engraved.Core.Tests.Application.Jobs;

public class TestNotificationService : INotificationService
{
  // Stands in for whatever users do while the job is busy sending.
  public Func<Task>? WhileSending { get; set; }

  public async Task<string?> SendNotification(
    ClientNotification notification,
    string entityId,
    bool doNotSend
  )
  {
    if (WhileSending != null)
    {
      await WhileSending();
    }

    return Guid.NewGuid().ToString();
  }
}
