using Engraved.Core.Application.CurrentUser;

namespace Engraved.TestUtils;

public class MockCurrentUserService : ICurrentUserService
{
  private string? _userName;

  public string? GetUserName()
  {
    return _userName;
  }

  public void SetUserName(string userName)
  {
    _userName = userName;
  }
}
