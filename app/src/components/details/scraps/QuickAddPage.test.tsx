import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { AppContextProvider } from "../../../AppContextProvider";
import { IScrapEntry } from "../../../serverApi/IScrapEntry";
import { QuickAddPage } from "./QuickAddPage";

vi.mock("../../common/JournalSelector", () => ({
  JournalSelector: () => null,
}));

vi.mock("../../layout/pages/Page", () => ({
  Page: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("./Scrap", () => ({
  Scrap: ({
    scrap,
    onCancelEditing,
  }: {
    scrap: IScrapEntry;
    onCancelEditing: () => void;
  }) => (
    <>
      <div data-testid="title">{scrap.title}</div>
      <div data-testid="notes">{scrap.notes}</div>
      <button onClick={onCancelEditing}>Cancel</button>
    </>
  ),
}));

async function renderQuickAdd(...initialEntries: string[]) {
  const rootRoute = createRootRoute();
  const addRoute = (path: string, component: React.FC) =>
    createRoute({ getParentRoute: () => rootRoute, path, component });

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      addRoute("/", () => <div>home</div>),
      addRoute("/tags", () => <div>tags</div>),
      addRoute("/quick-add", QuickAddPage),
    ]),
    history: createMemoryHistory({ initialEntries: [initialEntries[0]] }),
  });

  render(
    <AppContextProvider user={{ name: "Me" }}>
      <RouterProvider router={router} />
    </AppContextProvider>,
  );

  for (const entry of initialEntries.slice(1)) {
    await screen.findByText("tags");
    router.history.push(entry);
  }

  await screen.findByTestId("notes");
}

function getNotes() {
  return screen.getByTestId("notes").textContent;
}

describe("QuickAddPage", () => {
  it("should take over everything that is shared", async () => {
    await renderQuickAdd(
      "/quick-add?title=Title&text=Text&url=https%3A%2F%2Fexample.com%2Fa",
    );

    expect(screen.getByTestId("title").textContent).toBe("Title");
    expect(getNotes()).toBe("Text\nhttps://example.com/a");
  });

  it("should take over a URL shared on its own", async () => {
    await renderQuickAdd("/quick-add?url=https%3A%2F%2Fexample.com%2Fa");

    expect(getNotes()).toBe("https://example.com/a");
  });

  it("should not repeat a URL that is part of the text", async () => {
    await renderQuickAdd(
      "/quick-add?text=See%20https%3A%2F%2Fexample.com%2Fa&url=https%3A%2F%2Fexample.com%2Fa",
    );

    expect(getNotes()).toBe("See https://example.com/a");
  });

  it("should go home on cancel when there is no history", async () => {
    await renderQuickAdd("/quick-add?title=Title");

    fireEvent.click(screen.getByText("Cancel"));

    expect(await screen.findByText("home")).toBeTruthy();
  });

  it("should go back on cancel when there is history", async () => {
    await renderQuickAdd("/tags", "/quick-add");

    fireEvent.click(screen.getByText("Cancel"));

    expect(await screen.findByText("tags")).toBeTruthy();
  });
});
