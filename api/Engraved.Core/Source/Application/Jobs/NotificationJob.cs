using System.Diagnostics;
using Engraved.Core.Application.Persistence;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain;
using Engraved.Core.Domain.Entries;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Notifications;
using Engraved.Core.Domain.Schedules;
using Engraved.Core.Domain.Users;
using Microsoft.Extensions.Logging;

namespace Engraved.Core.Application.Jobs;

public class NotificationJob(
  ILogger<NotificationJob> logger,
  IUnrestrictedRepository unrestrictedRepository,
  IDateService dateService,
  INotificationService notificationService
)
{
  public async Task<NotificationJobResult> Execute(bool isDryRun)
  {
    var result = new NotificationJobResult();

    try
    {
      logger.LogInformation(
        "Starting {NotificationJobName} [Dry Run: {IsDryRun}]",
        nameof(NotificationJob),
        isDryRun
      );

      var watch = Stopwatch.StartNew();

      var entries = await unrestrictedRepository.SearchEntries(
        null,
        ScheduleMode.AnySchedule
      );
      await ProcessEntities(
        entries.OfType<IEntity>().ToArray(),
        isDryRun,
        result
      );

      var journals = await unrestrictedRepository.GetAllJournals(
        null,
        ScheduleMode.AnySchedule
      );
      await ProcessEntities(
        journals.OfType<IEntity>().ToArray(),
        isDryRun,
        result
      );

      logger.LogInformation(
        "Ending {JobName} after {ElapsedMs}ms",
        nameof(NotificationJob),
        watch.ElapsedMilliseconds
      );
    }
    catch (Exception ex)
    {
      logger.LogError(
        ex,
        "Error while processing job: {ExMessage}",
        ex.Message
      );
    }

    return result;
  }

  private async Task ProcessEntities(
    IEntity[] entities,
    bool isDryRun,
    NotificationJobResult result
  )
  {
    foreach (IEntity entity in entities)
    {
      foreach (
        (var userId, Schedule? schedule) in entity.Schedules.Where(s =>
          s.Value.NotifiedOn == null
          && s.Value.NextOccurrence < dateService.UtcNow
        )
      )
      {
        try
        {
          logger.LogInformation(
            "Notification for {Name} with ID {JournalId} to {User}, scheduled at {ScheduleNextOccurrence}",
            entity.GetType().Name,
            entity.Id,
            userId,
            schedule.NextOccurrence
          );

          IUser? user = await unrestrictedRepository.GetUser(userId);
          if (user == null)
          {
            throw new InvalidOperationException(
              $"User \"{userId}\" can not be loaded"
            );
          }

          if (!isDryRun)
          {
            var notificationId = await notificationService.SendNotification(
              new ClientNotification
              {
                UserId = user.GlobalUniqueId.ToString(),
                Title = GetNotificationTitle(entity),
                Message = await GetNotificationMessage(entity),
                OnClickUrl = schedule.OnClickUrl,
                Buttons = [],
              },
              entity.Id!,
              false
            );

            switch (entity)
            {
              case IJournal:
                await unrestrictedRepository.MarkJournalAsNotified(
                  entity.Id!,
                  userId,
                  schedule.NextOccurrence!.Value,
                  dateService.UtcNow,
                  notificationId
                );
                break;
              case IEntry:
                await unrestrictedRepository.MarkEntryAsNotified(
                  entity.Id!,
                  userId,
                  schedule.NextOccurrence!.Value,
                  dateService.UtcNow,
                  notificationId
                );
                break;
            }
          }

          switch (entity)
          {
            case IJournal:
              result.AddJournal(userId, entity.Id!);
              break;
            case IEntry:
              result.AddEntry(userId, entity.Id!);
              break;
          }
        }
        catch (Exception ex)
        {
          logger.LogError(
            ex,
            "Failed to process entry with ID {Id}",
            entity.Id
          );
        }
      }
    }
  }

  private static string? GetNotificationTitle(IEntity entity)
  {
    return entity switch
    {
      IJournal journal => journal.Name,
      ScrapsEntry scrapsEntry => scrapsEntry.Title,
      _ => string.Empty,
    };
  }

  private async Task<string> GetNotificationMessage(IEntity entity)
  {
    if (entity is ScrapsEntry scrapsEntry)
    {
      IJournal? journal = await unrestrictedRepository.GetJournal(
        scrapsEntry.ParentId
      );

      if (journal != null)
      {
        return $"Reminder in \"{journal.Name}\"";
      }
    }

    return "Reminder";
  }
}
