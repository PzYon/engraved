using System;
using System.IO;
using System.Linq;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Notifications;
using Engraved.Notifications.OneSignal;
using FluentAssertions;
using NUnit.Framework;
using OneSignalApi.Model;

namespace Engraved.Api.Tests;

public class OneSignalNotificationServiceShould
{
  [TestCase(JournalType.LogBook, "logbook")]
  [TestCase(null, "default")]
  public void Use_AbsolutePngIcons(JournalType? type, string expectedIcon)
  {
    Notification notification = Create("https://app.test/journals?a=b", type);

    notification
      .ChromeWebIcon.Should()
      .Be($"https://app.test/icons/notification-{expectedIcon}.png");
    notification
      .ChromeWebBadge.Should()
      .Be("https://app.test/icons/notification-badge.png");
  }

  [Test]
  public void OmitIcons_WhenAppUrlIsUnknown()
  {
    Notification notification = Create(null, JournalType.Timer);

    notification.ChromeWebIcon.Should().BeNull();
    notification.ChromeWebBadge.Should().BeNull();
  }

  [Test]
  public void Expire_AfterOneDay()
  {
    Create(null, null).Ttl.Should().Be(86400);
  }

  [Test]
  public void HaveIcon_ForEveryJournalType()
  {
    var icons = Path.Combine(FindRepositoryRoot(), "app", "public", "icons");

    Enum.GetNames<JournalType>()
      .Select(t => t.ToLowerInvariant())
      .Concat(["default", "badge"])
      .Where(name =>
        !File.Exists(Path.Combine(icons, $"notification-{name}.png"))
      )
      .Should()
      .BeEmpty();
  }

  private static Notification Create(string? url, JournalType? type)
  {
    return OneSignalNotificationService.CreateNotification(
      new ClientNotification
      {
        UserId = "user",
        Title = "Title",
        Message = "Message",
        OnClickUrl = url,
        JournalType = type,
      },
      "entity",
      "app"
    );
  }

  private static string FindRepositoryRoot()
  {
    var directory = new DirectoryInfo(AppContext.BaseDirectory);
    while (!File.Exists(Path.Combine(directory!.FullName, "AGENTS.md")))
    {
      directory = directory.Parent;
    }

    return directory.FullName;
  }
}
