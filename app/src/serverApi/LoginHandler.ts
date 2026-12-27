export class LoginHandler {
  // Shared by all requests that need a login at the same time, so there is
  // only one. Each of them retries on its own afterwards.
  private loginInFlight: Promise<void> | null = null;

  constructor(private login: () => Promise<void>) {}

  async loginAndRetry<T>(callServer: () => Promise<T>): Promise<T> {
    this.loginInFlight ??= this.login().finally(() => {
      this.loginInFlight = null;
    });

    await this.loginInFlight;

    return await callServer();
  }
}
