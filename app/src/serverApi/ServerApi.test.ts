import { ServerApi } from "./ServerApi";

describe("ServerApi", () => {
  describe("tryToLoginAgain", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
      ServerApi.sessionExpiryHandler.setIsExpired(false);
    });

    // Google's One Tap prompt can silently decide not to show, in which case
    // no callback ever fires. Before the timeout the whole app just hung
    // (issue #3009); now the UI is told to offer an explicit sign-in instead.
    it("should report an expired session when the google prompt never completes", () => {
      ServerApi.setGooglePrompt(() => {
        // silently does nothing, like a suppressed One Tap prompt
      });

      void ServerApi.tryToLoginAgain();

      expect(ServerApi.sessionExpiryHandler.isExpired).toBe(false);

      vi.advanceTimersByTime(ServerApi.loginPromptTimeoutMs);

      expect(ServerApi.sessionExpiryHandler.isExpired).toBe(true);
    });

    it("should not report an expired session before the timeout has elapsed", () => {
      ServerApi.setGooglePrompt(() => {
        // silently does nothing, like a suppressed One Tap prompt
      });

      void ServerApi.tryToLoginAgain();

      vi.advanceTimersByTime(ServerApi.loginPromptTimeoutMs - 1);

      expect(ServerApi.sessionExpiryHandler.isExpired).toBe(false);
    });
  });

  // The app can be on screen before the user is signed in, showing what it
  // has cached for them. Whatever it requests then must not go out without a
  // token - it has to wait for one.
  describe("requests before there is a session", () => {
    const fetchMock =
      vi.fn<(request: Request, config: RequestInit) => Promise<Response>>();

    function getRequestedPaths() {
      return fetchMock.mock.calls.map(([request]) =>
        new URL(request.url).pathname.replace(/^.*\/api/, ""),
      );
    }

    function nextTask() {
      return new Promise((resolve) => setTimeout(resolve, 0));
    }

    // Whether there is a session is static state, so every test needs a
    // ServerApi that has not seen one yet.
    async function importFreshServerApi() {
      vi.resetModules();
      return (await import("./ServerApi")).ServerApi;
    }

    beforeEach(() => {
      fetchMock.mockReset().mockImplementation(async (request: Request) => {
        const body = /\/auth\/(google|refresh)$/.test(request.url)
          ? { jwtToken: "the-token", user: { id: "user-id" } }
          : [];

        return new Response(JSON.stringify(body), { status: 200 });
      });

      vi.stubGlobal("fetch", fetchMock);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("should hold a request back until the user is signed in", async () => {
      const FreshServerApi = await importFreshServerApi();

      const journals = FreshServerApi.getJournals();
      await nextTask();

      expect(fetchMock).not.toHaveBeenCalled();

      await FreshServerApi.authenticate("google-credential");
      await journals;

      expect(getRequestedPaths()).toEqual(["/auth/google", "/journals"]);

      const [, journalsRequestConfig] = fetchMock.mock.calls[1];
      expect(journalsRequestConfig.headers).toMatchObject({
        Authorization: "Bearer the-token",
      });
    });

    it("should restore the session with the refresh-token cookie", async () => {
      const FreshServerApi = await importFreshServerApi();

      const journals = FreshServerApi.getJournals();
      const authResult = await FreshServerApi.refreshSession();
      await journals;

      expect(authResult?.user.id).toBe("user-id");
      expect(getRequestedPaths()).toEqual(["/auth/refresh", "/journals"]);

      const [[, refreshConfig], [, journalsConfig]] = fetchMock.mock.calls;
      expect(refreshConfig.credentials).toBe("include");
      expect(refreshConfig.body).toBeNull();
      expect(journalsConfig.credentials).toBe("same-origin");
      expect(journalsConfig.headers).toMatchObject({
        Authorization: "Bearer the-token",
      });
    });

    it("should resolve to null when the cookie cannot restore the session", async () => {
      const FreshServerApi = await importFreshServerApi();
      fetchMock.mockResolvedValue(new Response(null, { status: 401 }));

      expect(await FreshServerApi.refreshSession()).toBeNull();
    });

    it("should send the warm-up ping without waiting for a session", async () => {
      const FreshServerApi = await importFreshServerApi();

      await FreshServerApi.wakeMeUp();

      expect(getRequestedPaths()).toEqual(["/wake/me/up"]);
    });

    it("should abort a search when it is told to", async () => {
      const FreshServerApi = await importFreshServerApi();
      await FreshServerApi.authenticate("google-credential");

      fetchMock.mockImplementation(
        (_, { signal }) =>
          new Promise((_, reject) =>
            signal!.addEventListener("abort", () => reject(signal!.reason)),
          ),
      );

      const controller = new AbortController();
      const search = FreshServerApi.searchEntities(
        "text",
        false,
        [],
        false,
        controller.signal,
      );
      await nextTask();
      controller.abort();

      await expect(search).rejects.toMatchObject({ name: "AbortError" });
    });

    it("should still be able to abort a request that is retried", async () => {
      const FreshServerApi = await importFreshServerApi();
      await FreshServerApi.authenticate("google-credential");

      fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));

      const { signal } = new AbortController();
      await FreshServerApi.searchEntities("text", false, [], false, signal);

      expect(getRequestedPaths()).toEqual([
        "/auth/google",
        "/search/entities",
        "/auth/refresh",
        "/search/entities",
      ]);
      expect(fetchMock.mock.calls[3][1].signal).toBe(signal);
    });

    it("should sign in again when a 401 has no JSON body", async () => {
      const FreshServerApi = await importFreshServerApi();
      await FreshServerApi.authenticate("google-credential");

      fetchMock.mockResolvedValueOnce(
        new Response("<html></html>", { status: 401 }),
      );

      await FreshServerApi.getJournals();

      expect(getRequestedPaths()).toEqual([
        "/auth/google",
        "/journals",
        "/auth/refresh",
        "/journals",
      ]);
    });

    it.each([
      [
        "the message of the API",
        '{"message":"not allowed"}',
        "403: not allowed",
      ],
      ["an HTML page", "<html>Bad Gateway</html>", "403: -"],
      ["no body", "", "403: -"],
      ["JSON without a message", '{"title":"Bad Request"}', "403: -"],
    ])(
      "should report the status of a failed request with %s",
      async (_, body, expectedMessage) => {
        const FreshServerApi = await importFreshServerApi();
        await FreshServerApi.authenticate("google-credential");

        fetchMock.mockResolvedValueOnce(new Response(body, { status: 403 }));

        await expect(FreshServerApi.getJournals()).rejects.toMatchObject({
          status: 403,
          message: expectedMessage,
        });
      },
    );
  });
});
