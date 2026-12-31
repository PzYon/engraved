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
            ClientNotification notification = await CreateNotification(
              entity,
              schedule
            );
            notification.UserId = user.GlobalUniqueId.ToString();

            var notificationId = await notificationService.SendNotification(
              notification,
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

  private async Task<ClientNotification> CreateNotification(
    IEntity entity,
    Schedule schedule
  )
  {
    IJournal? journal = entity switch
    {
      IJournal j => j,
      IEntry entry => await unrestrictedRepository.GetJournal(entry.ParentId),
      _ => null,
    };

    var entryTitle = (entity as ScrapsEntry)?.Title;

    return new ClientNotification
    {
      Title = string.IsNullOrWhiteSpace(entryTitle)
        ? journal?.Name
        : entryTitle,
      Message = await GetNotificationMessage(entity, journal, schedule),
      OnClickUrl = schedule.OnClickUrl,
      JournalType = journal?.Type,
      Buttons = GetButtons(entity, schedule),
    };
  }

  private async Task<string> GetNotificationMessage(
    IEntity entity,
    IJournal? journal,
    Schedule schedule
  )
  {
    var parts = new List<string>();

    if (entity is IJournal scheduledJournal)
    {
      parts.Add("Time to add an entry");

      var lastEntry = await GetLastEntryText(scheduledJournal);
      if (lastEntry != null)
      {
        parts.Add(lastEntry);
      }
    }
    else
    {
      parts.Add(
        journal == null ? "Reminder" : $"Reminder in \"{journal.Name}\""
      );
    }

    if (!string.IsNullOrEmpty(schedule.Recurrence?.DateString))
    {
      parts.Add($"repeats every {schedule.Recurrence.DateString}");
    }

    return string.Join(" · ", parts);
  }

  private async Task<string?> GetLastEntryText(IJournal journal)
  {
    var entries = await unrestrictedRepository.GetEntriesForAccessibleJournal(
      journal,
      limit: 1
    );

    TimeSpan? age = dateService.UtcNow - entries.FirstOrDefault()?.DateTime;

    // The time zone of the user is not known, so this can not say "today" or "yesterday".
    return age switch
    {
      null => null,
      { Ticks: < 0 } => null,
      { Days: 0 } => "last one less than a day ago",
      { Days: 1 } => "last one 1 day ago",
      _ => $"last one {age.Value.Days} days ago",
    };
  }

  private static List<NotificationButton> GetButtons(
    IEntity entity,
    Schedule schedule
  )
  {
    // The API does not know where the app is hosted, but the URL set by the app does.
    if (
      entity is not IJournal journal
      || !Uri.TryCreate(schedule.OnClickUrl, UriKind.Absolute, out Uri? url)
    )
    {
      return [];
    }

    var origin = url.GetLeftPart(UriPartial.Authority);

    return
    [
      new NotificationButton
      {
        Key = "add-entry",
        Label = "Add entry",
        Url =
          $"{origin}/journals/details/{journal.Id}/?action-key=add-entry&selected-item={journal.Id}",
      },
    ];
  }
}
