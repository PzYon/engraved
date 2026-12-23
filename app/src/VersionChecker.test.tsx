import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { isNewVersionAvailable } from "./isNewVersionAvailable";
import { applyNewVersion, downloadNewVersion } from "./serviceWorkerUpdater";
import { VersionChecker } from "./VersionChecker";

vi.mock("./env/envSettings", () => ({
  envSettings: { isDev: false },
}));

vi.mock("./isNewVersionAvailable", () => ({
  isNewVersionAvailable: vi.fn(),
}));

vi.mock("./serviceWorkerUpdater", () => ({
  applyNewVersion: vi.fn(),
  downloadNewVersion: vi.fn(() => Promise.resolve()),
}));

describe("VersionChecker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should download a new version before the user asks for it", async () => {
    vi.mocked(isNewVersionAvailable).mockResolvedValue(true);

    renderVersionChecker();

    expect(await screen.findByRole("button")).toBeDefined();
    expect(downloadNewVersion).toHaveBeenCalledOnce();
    expect(applyNewVersion).not.toHaveBeenCalled();
  });

  it("should not download anything when there is no new version", async () => {
    vi.mocked(isNewVersionAvailable).mockResolvedValue(false);

    const queryClient = renderVersionChecker();

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(isNewVersionAvailable).toHaveBeenCalledOnce();
    expect(downloadNewVersion).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

function renderVersionChecker() {
  const queryClient = new QueryClient();

  render(
    <QueryClientProvider client={queryClient}>
      <VersionChecker />
    </QueryClientProvider>,
  );

  return queryClient;
}
