using Engraved.Core.Application.Persistence;
using Engraved.Core.Domain.Notifications;
using Microsoft.Extensions.Options;
using OneSignalApi.Api;
using OneSignalApi.Client;
using OneSignalApi.Model;

namespace Engraved.Notifications.OneSignal;

public class OneSignalNotificationService(IOptions<OneSignalConfig> config)
  : INotificationService
{
  // A reminder that could not be delivered for a day is no longer of use.
  private const int TimeToLiveInSeconds = 24 * 60 * 60;

  public async Task<string?> SendNotification(
    ClientNotification clientNotification,
    string entityId,
    bool doNotSend
  )
  {
    EnsureValidConfig();

    if (string.IsNullOrEmpty(clientNotification.UserId))
    {
      throw new NotAllowedOperationException(
        $"Cannot send OneSignal message, as {nameof(ClientNotification.UserId)} is not available."
      );
    }

    Notification notification = CreateNotification(
      clientNotification,
      entityId,
      config.Value.AppId!
    );

    if (doNotSend)
    {
      return null;
    }

    CreateNotificationSuccessResponse response = await GetApiInstance()
      .CreateNotificationAsync(notification);

    return response.Id;
  }

  public static Notification CreateNotification(
    ClientNotification clientNotification,
    string entityId,
    string appId
  )
  {
    // valid resources:
    // https://github.com/OneSignal/onesignal-dotnet-api/blob/main/docs/Notification.md
    // https://documentation.onesignal.com/docs/push-notification-guide

    var notificationKey = (entityId + "::" + clientNotification.UserId).Replace(
      "-",
      ""
    );

    return new Notification(
      appId: appId,
      webPushTopic: notificationKey,
      collapseId: notificationKey,
      targetChannel: Notification.TargetChannelEnum.Push,
      includeAliases: new Dictionary<string, List<string>>
      {
        { "external_id", [clientNotification.UserId!] },
      },
      headings: new LanguageStringMap(clientNotification.Title),
      contents: new LanguageStringMap(clientNotification.Message),
      url: clientNotification.OnClickUrl,
      chromeWebIcon: GetIconUrl(
        clientNotification,
        clientNotification.JournalType?.ToString().ToLowerInvariant()
          ?? "default"
      ),
      // Android only uses the transparency of this one, and does not support SVG.
      chromeWebBadge: GetIconUrl(clientNotification, "badge"),
      ttl: TimeToLiveInSeconds,
      // 10 = high priority. For web push (Android PWA = "ChromeWeb") this raises the
      // delivery urgency so the device is woken from doze mode. This is the only
      // server-side delivery lever that applies to web push.
      // Note: "androidVisibility" was tried (PR #2772) but only affects the native
      // Android SDK, not web push, so it is intentionally omitted here. The remaining
      // unreliability on Android is device-side (battery optimization suspending the
      // browser/PWA) and cannot be overridden from the payload. See issue #2822.
      priority: 10,
      webButtons: clientNotification
        .Buttons.Select(b => new WebButton
        {
          Id = b.Key,
          Url = b.Url,
          Text = b.Label,
        })
        .ToList()
    );
  }

  // The icons are part of the app, which is where the notification leads to.
  private static string? GetIconUrl(
    ClientNotification clientNotification,
    string name
  )
  {
    return Uri.TryCreate(
      clientNotification.OnClickUrl,
      UriKind.Absolute,
      out Uri? url
    )
      ? $"{url.GetLeftPart(UriPartial.Authority)}/icons/notification-{name}.png"
      : null;
  }

  private void EnsureValidConfig()
  {
    if (string.IsNullOrEmpty(config.Value.AppId))
    {
      throw new ArgumentException(
        $"\"{nameof(config.Value.AppId)}\" is not set, please do so in your environment settings."
      );
    }

    if (string.IsNullOrEmpty(config.Value.AppSecret))
    {
      throw new ArgumentException(
        $"\"{nameof(config.Value.AppSecret)}\" is not set, please do so in your environment settings."
      );
    }
  }

  private DefaultApi GetApiInstance()
  {
    return new DefaultApi(
      new Configuration
      {
        BasePath = "https://onesignal.com/api/v1",
        AccessToken = config.Value.AppSecret,
      }
    );
  }
}
