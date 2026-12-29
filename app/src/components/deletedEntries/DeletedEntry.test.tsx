import React, { Suspense } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { DeletedEntry } from "./DeletedEntry";
import { IDeletedEntry } from "../../serverApi/IDeletedEntry";
import { ScrapType } from "../../serverApi/IScrapEntry";

vi.mock("../../AppContext", () => ({
  useAppContext: () => ({ user: { id: "me" } }),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useSearch: () => undefined,
}));

describe("DeletedEntry", () => {
  it("shows a placeholder instead of an image", async () => {
    const { container } = renderEntry({
      title: "My scrap",
      scrapType: ScrapType.Markdown,
      notes: "**bold** ![cat.png](engraved:file/some-id)",
    });

    expect(await screen.findByText("[Image: cat.png]")).toBeTruthy();
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByText("My scrap")).toBeTruthy();
    expect(screen.getByText("My journal")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows the items of a list, which cannot be changed", async () => {
    renderEntry({
      title: "",
      scrapType: ScrapType.List,
      notes: JSON.stringify([
        { label: "open", isCompleted: false, depth: 0 },
        { label: "**done**", isCompleted: true, depth: 1 },
      ]),
    });

    expect((await screen.findByText("done")).tagName).toBe("STRONG");

    const checkboxes = screen.getAllByRole<HTMLInputElement>("checkbox");
    expect(checkboxes.map((c) => c.checked)).toEqual([false, true]);
    expect(checkboxes.every((c) => c.disabled)).toBe(true);
  });

  it("copes with an entry without a type, title or notes", async () => {
    renderEntry({});

    expect(await screen.findByText("My journal")).toBeTruthy();
  });

  it("offers to delete it", async () => {
    const onDelete = vi.fn();
    renderEntry({}, onDelete);

    fireEvent.click(await screen.findByLabelText("Delete permanently"));

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  function renderEntry(
    entry: Partial<IDeletedEntry["entry"]>,
    onDelete = vi.fn(),
  ) {
    return render(
      <Suspense>
        <DeletedEntry
          deletedEntry={{
            id: "id",
            journalName: "My journal",
            deletedOn: "2025-01-02T03:04:05Z",
            entry: { dateTime: "2024-01-02T03:04:05Z", ...entry },
          }}
          onDelete={onDelete}
        />
      </Suspense>,
    );
  }
});
