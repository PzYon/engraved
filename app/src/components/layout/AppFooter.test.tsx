import { act, render, screen } from "@testing-library/react";
import { AppFooter } from "./AppFooter";
import { buildInfo } from "../../env/buildInfo";

vi.mock("../../env/buildInfo", () => ({
  buildInfo: {
    commitHash: "abc",
    version: "1",
    mergeDateTime: "2026-01-01T00:00:00Z",
    branchName: "",
  },
}));

const apiSystemInfo = {
  commitHash: "def",
  version: "2",
  mergeDateTime: "2026-01-01T00:00:00Z",
};

vi.mock("../../serverApi/reactQuery/queries/useApiSystemInfoQuery", () => ({
  useApiSystemInfoQuery: () => apiSystemInfo,
}));

vi.mock("../../AppContext", () => ({
  useAppContext: () => ({ user: { isAdmin: false } }),
}));

vi.mock("../common/FormatDate", () => ({ FormatDate: () => null }));

vi.mock("../common/actions/ActionLink", () => ({
  ActionLink: () => <a href="https://github.com">GitHub</a>,
}));

describe("AppFooter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function renderFooter(branchName: string) {
    buildInfo.branchName = branchName;
    render(<AppFooter />);
    act(() => vi.advanceTimersByTime(1000));
  }

  it("shows the branch name left of the GitHub link", () => {
    renderFooter("my-branch");

    expect(screen.getByText("my-branch").nextElementSibling?.textContent).toBe(
      "GitHub",
    );
  });

  it("shows only the GitHub link without a branch name", () => {
    renderFooter("");

    expect(screen.getByText("GitHub").parentElement?.children).toHaveLength(1);
  });
});
