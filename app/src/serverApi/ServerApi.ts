import { IEntry } from "./IEntry";
import { IJournal } from "./IJournal";
import { JournalType } from "./JournalType";
import { IAddJournalCommand } from "./commands/IAddJournalCommand";
import { IUpsertEntryCommand } from "./commands/IUpsertEntryCommand";
import { IEditJournalCommand } from "./commands/IEditJournalCommand";
import { envSettings } from "../env/envSettings";
import { IApiError } from "./IApiError";
import { ICommandResult } from "./ICommandResult";
import { ICreateFileUploadResult } from "./ICreateFileUploadResult";
import { getContentType } from "../fileStorage/fileStorageApi";
import { IAuthResult } from "./IAuthResult";
import { IUser } from "./IUser";
import { getMillisecondsUntilRefresh } from "./authentication/tokenRefresh";
import { ApiError } from "./ApiError";
import { IUpdatePermissions } from "./IUpdatePermissions";
import { IJournalAttributeValues } from "./IJournalAttributeValues";
import { stringifyAttributeValues } from "./stringifyAttributeValues";
import { IDateConditions } from "../components/details/JournalContext";
import { LoadingHandler } from "./LoadingHandler";
import { SessionExpiryHandler } from "./SessionExpiryHandler";
import { IGetAllEntriesQueryResult } from "./IGetAllEntriesQueryResult";
import { ISearchEntitiesResult } from "./ISearchEntitiesResult";
import { IApiSystemInfo } from "./IApiSystemInfo";
import { IAdminUserItem } from "./IAdminUserItem";
import { IDeleteUserConfirmationResult } from "./IDeleteUserConfirmationResult";
import { LoginHandler } from "./LoginHandler";
import {
  IAddScheduleToEntryCommand,
  IAddScheduleToJournalCommand,
} from "./commands/IAddScheduleCommand";
import { IScheduleDefinition } from "./IScheduleDefinition";
import { ICleanupUserTagsCommandResult } from "./CleanupUserTagsResult";
import { ICleanupUserTagsCommand } from "./ICleanupUserTagsCommand";
import { StorageWrapper } from "../util/StorageWrapper";
import { IScratchpad } from "./IScratchpad";
import { IDeletedEntry } from "./IDeletedEntry";

type HttpMethod = "GET" | "PUT" | "POST" | "PATCH" | "DELETE";

// Serializes params to a query string (incl. the leading "?"), or an empty
// string when there are none. URLSearchParams percent-encodes keys and values,
// so search text containing "&", "#", "+" etc. no longer corrupts the request.
function toQueryString(params: URLSearchParams): string {
  const query = params.toString();
  return query ? `?${query}` : "";
}

// What may be requested before there is a session: the warm-up ping, and the
// requests that create the session.
const urlsNotNeedingASession = ["/wake/me/up", "/auth/google", "/auth/refresh"];

// The refresh token is an httpOnly cookie that only these endpoints read or
// write. Cross-origin requests carry cookies only when asked to.
const urlsUsingTheRefreshTokenCookie = [
  "/auth/google",
  "/auth/e2e",
  "/auth/refresh",
  "/auth/revoke-refresh-tokens",
  "/auth/sign-out",
];

// Not every error comes from our API: a gateway in front of it answers with an
// HTML page, e.g. while the API restarts.
function parseApiError(text: string): IApiError | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export class ServerApi {
  private static _loginHandler = new LoginHandler(() =>
    ServerApi.tryToLoginAgain(),
  );

  static loadingHandler: LoadingHandler = new LoadingHandler();

  static sessionExpiryHandler: SessionExpiryHandler =
    new SessionExpiryHandler();

  static e2eStorage = new StorageWrapper(localStorage);

  private static _jwtToken: string;

  // Resolved as soon as there is a token to send. The app can be on screen
  // before that, showing what it has cached for the user of last time (see
  // Bootstrapper), and whatever it requests until then has to wait instead of
  // going out unauthenticated.
  private static resolveSignedIn: () => void;
  private static signedIn = new Promise<void>((resolve) => {
    ServerApi.resolveSignedIn = resolve;
  });
  private static _isE2eTest: boolean =
    ServerApi.e2eStorage.getValue<boolean>("isE2eTest") ?? false;

  private static googlePrompt: () => void;

  private static onAuthenticated: (() => void) | null;

  private static refreshTimer: ReturnType<typeof setTimeout> | undefined;

  // De-dupes concurrent refreshes (e.g. several requests 401 at once).
  private static refreshInFlight: Promise<IAuthResult | null> | null = null;

  // Grace period the silent Google prompt gets before we assume it will never
  // show and ask the user to sign in explicitly.
  static loginPromptTimeoutMs = 6000;

  private static loginPromptTimer: ReturnType<typeof setTimeout> | undefined;

  static setGooglePrompt(googlePrompt: () => void) {
    ServerApi.googlePrompt = googlePrompt;
  }

  // Re-authenticates via Google's One Tap prompt. That prompt can silently
  // decline to show (dismissal cooldown, blocked third-party sign-in, FedCM
  // quiet period) and - since FedCM removed the moment notifications - nothing
  // tells us it did. Without the timeout below the returned promise would then
  // stay pending forever, wedging the request that triggered it, everything
  // queued behind it in LoginHandler and the loading indicator, leaving a full
  // page reload as the only way out (issue #3009).
  //
  // The promise is deliberately left open when the timeout hits: we only ask
  // the UI to offer an explicit sign-in button. Whichever sign-in completes
  // first - a late One Tap or that button - resolves it, and the original
  // request is retried as usual.
  static async tryToLoginAgain(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!ServerApi.googlePrompt) {
        reject(
          new ApiError(401, {
            message: "Failed to login again as google prompt is not available.",
          }),
        );
        return;
      }

      ServerApi.onAuthenticated = () => resolve();

      ServerApi.clearLoginPromptTimeout();
      ServerApi.loginPromptTimer = setTimeout(
        () => ServerApi.sessionExpiryHandler.setIsExpired(true),
        ServerApi.loginPromptTimeoutMs,
      );

      ServerApi.googlePrompt();
    });
  }

  private static clearLoginPromptTimeout() {
    if (ServerApi.loginPromptTimer) {
      clearTimeout(ServerApi.loginPromptTimer);
      ServerApi.loginPromptTimer = undefined;
    }
  }

  static async wakeMeUp(): Promise<void> {
    return await ServerApi.executeRequest<void>("/wake/me/up");
  }

  static async setUpForTests(jwtToken: string): Promise<IAuthResult> {
    ServerApi.setToken(jwtToken);

    ServerApi._isE2eTest = true;
    ServerApi.e2eStorage.setValue("isE2eTest", true);

    const authResult = await ServerApi.executeRequest<IAuthResult>(
      "/auth/e2e",
      "POST",
    );

    this.handleAuthenticated(authResult);

    return authResult;
  }

  static isTestMode(): boolean {
    return ServerApi._isE2eTest;
  }

  static async authenticate(token: string): Promise<IAuthResult> {
    const authResult: IAuthResult = await ServerApi.executeRequest(
      "/auth/google",
      "POST",
      { token: token },
    );

    this.handleAuthenticated(authResult);
    return authResult;
  }

  private static setToken(jwtToken: string) {
    ServerApi._jwtToken = jwtToken;
    ServerApi.resolveSignedIn();
  }

  private static handleAuthenticated(authResult: IAuthResult) {
    ServerApi.setToken(authResult.jwtToken);

    ServerApi.scheduleTokenRefresh(authResult.expiresAt);

    // Any successful authentication (silent refresh or Google) ends the
    // expired state, so a stale "session expired" prompt never lingers.
    ServerApi.clearLoginPromptTimeout();
    ServerApi.sessionExpiryHandler.setIsExpired(false);

    ServerApi.onAuthenticated?.();
    ServerApi.onAuthenticated = null;
  }

  // Exchanges the refresh-token cookie for a fresh access token (and a rotated
  // cookie) via a silent background request - no Google, no UI. This is also
  // what restores the session after a reload. Resolves to null if there is no
  // usable cookie (or no connection), so the caller can fall back to Google.
  static refreshSession(): Promise<IAuthResult | null> {
    ServerApi.refreshInFlight ??= ServerApi.doRefresh().finally(() => {
      ServerApi.refreshInFlight = null;
    });

    return ServerApi.refreshInFlight;
  }

  private static async doRefresh(): Promise<IAuthResult | null> {
    try {
      const authResult = await ServerApi.executeRequest<IAuthResult>(
        "/auth/refresh",
        "POST",
        undefined,
        true, // don't run the 401-refresh handler for the refresh call itself
      );

      ServerApi.handleAuthenticated(authResult);
      return authResult;
    } catch {
      return null;
    }
  }

  private static scheduleTokenRefresh(expiresAt: string | undefined) {
    if (ServerApi._isE2eTest || !expiresAt) {
      return;
    }

    if (ServerApi.refreshTimer) {
      clearTimeout(ServerApi.refreshTimer);
    }

    ServerApi.refreshTimer = setTimeout(() => {
      void ServerApi.refreshSession().then((refreshed) => {
        // Refresh token expired/invalid (e.g. tab open longer than its
        // lifetime): fall back to Google. The reactive 401 handler is a
        // further safety net.
        if (!refreshed) {
          ServerApi.tryToLoginAgain().catch(() => {});
        }
      });
    }, getMillisecondsUntilRefresh(expiresAt));
  }

  static async addJournalToFavorites(journalId: string): Promise<void> {
    return await ServerApi.executeRequest(
      `/user/favorites/${journalId}`,
      "PATCH",
    );
  }

  static async removeJournalFromFavorites(journalId: string): Promise<void> {
    return await ServerApi.executeRequest(
      `/user/favorites/${journalId}`,
      "DELETE",
    );
  }

  static async getJournals(
    searchText?: string,
    journalTypes?: JournalType[],
    favoritesOnly?: boolean,
    journalIds?: string[],
  ): Promise<IJournal[]> {
    const paramsString = this.getParamsString(
      searchText,
      journalTypes,
      favoritesOnly,
      journalIds,
    );

    return await ServerApi.executeRequest(`/journals${paramsString}`);
  }

  static async getJournal(journalId: string): Promise<IJournal> {
    return await ServerApi.executeRequest(`/journals/${journalId}`);
  }

  static async getActiveEntry(journalId: string): Promise<IEntry | null> {
    return await ServerApi.executeRequest(
      `/entries/journal/${journalId}/active`,
    );
  }

  static async getEntry(entryId: string): Promise<IEntry> {
    return await ServerApi.executeRequest(`/entries/${entryId}`);
  }

  static async getAllEntries(
    searchText: string,
    journalTypes: JournalType[],
  ): Promise<IGetAllEntriesQueryResult> {
    const paramsString = this.getParamsString(searchText, journalTypes);
    return await ServerApi.executeRequest(`/entries${paramsString}`);
  }

  static async addJournal(
    name: string,
    description: string,
    type: JournalType,
  ): Promise<ICommandResult> {
    const payload: IAddJournalCommand = {
      name: name,
      description: description,
      type: type,
    };

    return await ServerApi.executeRequest("/journals", "POST", payload);
  }

  static async editJournal(
    journalId: string,
    journal: IJournal,
  ): Promise<ICommandResult> {
    const payload: IEditJournalCommand = {
      journalId: journalId,
      name: journal.name,
      description: journal.description,
      notes: journal.notes,
      attributes: journal.attributes,
      thresholds: journal.thresholds,
      customProps: journal.customProps,
    };

    return await ServerApi.executeRequest("/journals/", "PUT", payload);
  }

  static async deleteJournal(journalId: string): Promise<ICommandResult> {
    return await ServerApi.executeRequest(`/journals/${journalId}/`, "DELETE");
  }

  static async modifyJournalPermissions(
    journalId: string,
    permissions: IUpdatePermissions,
  ): Promise<ICommandResult> {
    return await ServerApi.executeRequest(
      `/journals/${journalId}/permissions`,
      "PUT",
      permissions,
    );
  }

  static async modifyJournalSchedule(
    journalId: string | undefined,
    scheduleDefinition: IScheduleDefinition,
  ): Promise<ICommandResult> {
    const cmd: IAddScheduleToJournalCommand = {
      journalId,
      ...scheduleDefinition,
    };

    return await ServerApi.executeRequest(
      `/journals/${journalId}/schedule`,
      "POST",
      cmd,
    );
  }

  static async modifyEntrySchedule(
    entryId: string,
    scheduleDefinition: IScheduleDefinition,
  ): Promise<ICommandResult> {
    const cmd: IAddScheduleToEntryCommand = {
      entryId,
      ...scheduleDefinition,
    };

    return await ServerApi.executeRequest(
      `/entries/${entryId}/schedule`,
      "POST",
      cmd,
    );
  }

  static async getJournalEntries(
    journalId: string,
    attributeValues: IJournalAttributeValues,
    dateConditions: IDateConditions,
    searchText: string,
  ): Promise<IEntry[]> {
    const attributeValuesString = stringifyAttributeValues(attributeValues);

    const urlParams = new URLSearchParams();

    if (attributeValuesString) {
      urlParams.set("attributeValues", attributeValuesString);
    }

    if (dateConditions.from) {
      urlParams.set("fromDate", dateConditions.from.toISOString());
    }

    if (dateConditions.to) {
      urlParams.set("toDate", dateConditions.to.toISOString());
    }

    if (searchText) {
      urlParams.set("searchText", searchText);
    }

    const params = toQueryString(urlParams);

    return await ServerApi.executeRequest(
      `/entries/journal/${journalId}${params}`,
    );
  }

  static async upsertEntry(
    command: IUpsertEntryCommand,
    urlSegment: string,
  ): Promise<ICommandResult> {
    return await ServerApi.executeRequest(
      `/entries/${urlSegment}`,
      "POST",
      command,
    );
  }

  static async deleteEntry(entryId: string): Promise<ICommandResult> {
    return await ServerApi.executeRequest(
      `/entries/${entryId}`,
      "DELETE",
      null,
    );
  }

  static async createFileUpload(
    journalId: string,
    file: File,
    width?: number,
    height?: number,
  ): Promise<ICreateFileUploadResult> {
    return await ServerApi.executeRequest("/files", "POST", {
      journalId,
      fileName: file.name,
      contentType: getContentType(file),
      contentLength: file.size,
      width,
      height,
    });
  }

  static async getFileUrl(fileId: string): Promise<string> {
    const result: { url: string } = await ServerApi.executeRequest(
      `/files/${fileId}/url`,
    );

    return result.url;
  }

  static async moveEntry(entryId: string, targetJournalId: string) {
    return await ServerApi.executeRequest(
      `/entries/${entryId}/move/${targetJournalId}`,
      "PUT",
      null,
    );
  }

  static async getSystemInfo(): Promise<IApiSystemInfo> {
    return await ServerApi.executeRequest(`/system_info`, "GET", null);
  }

  static async getCurrentUser(): Promise<IUser> {
    return await ServerApi.executeRequest(`/user`, "GET", null);
  }

  static async getAdminUsersOverview(): Promise<IAdminUserItem[]> {
    return await ServerApi.executeRequest(`/admin/users`, "GET", null);
  }

  static async requestDeleteUserConfirmation(
    userId: string,
  ): Promise<IDeleteUserConfirmationResult> {
    return await ServerApi.executeRequest(
      `/admin/users/${userId}/delete-confirmation`,
      "POST",
    );
  }

  static async deleteAdminUser(
    userId: string,
    confirmationToken: string,
  ): Promise<ICommandResult> {
    return await ServerApi.executeRequest(`/admin/users/${userId}`, "DELETE", {
      userId: userId,
      confirmationToken: confirmationToken,
    });
  }

  static async updateUserTags(tagNames: Record<string, string>): Promise<void> {
    return await ServerApi.executeRequest("/user/tags", "PATCH", {
      tagNames: tagNames,
    });
  }

  static async updateJournalUserTags(
    journalId: string,
    tagIds: string[],
  ): Promise<void> {
    return await ServerApi.executeRequest(
      `/journals/${journalId}/tags`,
      "PATCH",
      {
        journalId: journalId,
        tagIds: tagIds,
      },
    );
  }

  static async cleanupUserTags(
    isDryRun: boolean,
  ): Promise<ICleanupUserTagsCommandResult> {
    return await ServerApi.executeRequest(`/user/tags/cleanup`, "POST", {
      dryRun: isDryRun,
    } as ICleanupUserTagsCommand);
  }

  static async searchEntities(
    searchText: string,
    scheduledOnly: boolean,
    onlyEntriesOfTypes: JournalType[],
    onlyConsiderTitle: boolean,
    signal?: AbortSignal,
  ): Promise<ISearchEntitiesResult> {
    const urlParams = new URLSearchParams();

    if (searchText) {
      urlParams.set("searchText", searchText);
    }

    if (onlyConsiderTitle) {
      urlParams.set("onlyConsiderTitle", String(onlyConsiderTitle));
    }

    if (scheduledOnly) {
      urlParams.set("scheduledOnly", String(scheduledOnly));
    }

    if (onlyEntriesOfTypes?.length) {
      urlParams.set("onlyEntriesOfTypes", onlyEntriesOfTypes.join(","));
    }

    const params = toQueryString(urlParams);

    return await ServerApi.executeRequest(
      `/search/entities${params}`,
      "GET",
      undefined,
      false,
      signal,
    );
  }

  static async getRelatedEntities(
    entityId: string,
    entityType: "Journal" | "Entry",
  ): Promise<ISearchEntitiesResult> {
    const urlParams = new URLSearchParams();
    urlParams.set("entityId", entityId);
    urlParams.set("entityType", entityType);

    return await ServerApi.executeRequest(
      `/search/related${toQueryString(urlParams)}`,
    );
  }

  // null for a scratchpad that has never been saved.
  static async getScratchpad(): Promise<IScratchpad | null> {
    return await ServerApi.executeRequest(`/user/scratchpad`);
  }

  static async saveScratchpad(content: string): Promise<void> {
    return await ServerApi.executeRequest(`/user/scratchpad`, "PUT", {
      content,
    });
  }

  // The most recently deleted one first.
  static async getDeletedEntries(): Promise<IDeletedEntry[]> {
    return await ServerApi.executeRequest(`/user/deleted-entries`);
  }

  static async removeDeletedEntry(id: string): Promise<ICommandResult> {
    return await ServerApi.executeRequest(
      `/user/deleted-entries/${id}`,
      "DELETE",
    );
  }

  static async clearDeletedEntries(): Promise<ICommandResult> {
    return await ServerApi.executeRequest(`/user/deleted-entries`, "DELETE");
  }

  static async exportData() {
    return await ServerApi.executeRequest(`/user/export-data`, "GET");
  }

  static async sendTestNotification(): Promise<void> {
    return await ServerApi.executeRequest(
      `/notifications/send_test`,
      "POST",
      null,
    );
  }

  static async clearBackendCache(): Promise<void> {
    return await ServerApi.executeRequest(`/system_config/clear-cache`, "POST");
  }

  static async signOutOtherDevices(): Promise<void> {
    return await ServerApi.executeRequest(
      `/auth/revoke-refresh-tokens`,
      "POST",
    );
  }

  // Revokes this device's refresh token and has the API delete its cookie.
  static async signOut(): Promise<void> {
    return await ServerApi.executeRequest(`/auth/sign-out`, "POST");
  }

  static async executeRequest<T = void>(
    url: string,
    method: HttpMethod = "GET",
    payload: unknown = undefined,
    isRetry = false,
    signal: AbortSignal | undefined = undefined,
  ): Promise<T> {
    try {
      ServerApi.loadingHandler.oneMore();

      if (!urlsNotNeedingASession.includes(url)) {
        await ServerApi.signedIn;
      }

      const start = performance.now();

      const response = await ServerApi.getResponse(
        url,
        method,
        payload,
        signal,
      );

      ServerApi.printPerfData(method, url, response, start);

      const text = await response.text();

      if (response.ok) {
        return JSON.parse(text || "null");
      }

      if (response.status === 401 && !isRetry) {
        // First try a silent refresh-token exchange; only if that fails fall
        // back to a full Google sign-in.
        if (await ServerApi.refreshSession()) {
          return ServerApi.executeRequest(url, method, payload, true, signal);
        }

        return this._loginHandler.loginAndRetry(() =>
          ServerApi.executeRequest(url, method, payload, true, signal),
        );
      }

      throw new ApiError(response.status, parseApiError(text));
    } finally {
      ServerApi.loadingHandler.oneLess();
    }
  }

  private static async getResponse(
    url: string,
    method: HttpMethod,
    payload: unknown,
    signal: AbortSignal | undefined,
  ) {
    const requestConfig: RequestInit = {
      method: method,
      body: payload ? JSON.stringify(payload) : null,
      headers: this.getHeaders(),
      credentials: urlsUsingTheRefreshTokenCookie.includes(url)
        ? "include"
        : "same-origin",
      signal,
    };

    return await fetch(new Request(this.getBaseUrl() + url), requestConfig);
  }

  private static getHeaders() {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (ServerApi._jwtToken) {
      headers["Authorization"] = "Bearer " + ServerApi._jwtToken;
    }
    return headers;
  }

  private static getParamsString(
    searchText: string | undefined,
    journalTypes: JournalType[] | undefined,
    favoritesOnly?: boolean,
    journalIds?: string[],
  ) {
    const params = new URLSearchParams();

    if (searchText) {
      params.set("searchText", searchText);
    }

    if (journalTypes?.length) {
      params.set("journalTypes", journalTypes.join(","));
    }

    if (favoritesOnly) {
      params.set("favoritesOnly", "true");
    }

    if (journalIds?.length) {
      params.set("journalIds", journalIds.join(","));
    }

    return toQueryString(params);
  }

  private static getBaseUrl() {
    if (ServerApi._isE2eTest) {
      return "http://localhost:5072/api";
    }

    return envSettings.apiBaseUrl;
  }

  private static printPerfData(
    method: HttpMethod,
    url: string,
    response: Response,
    start: number,
  ) {
    if (!envSettings.isDev) {
      return;
    }

    const total = Math.round(performance.now() - start);
    const server = Number(response.headers.get("server-action-duration"));
    const network = total - server;
    const status = response.status;

    console.info(
      `ServerApi: ${method} ${url} [${status}]: Server ${server} + Network ${network} = Total ${total} `,
    );
  }
}
