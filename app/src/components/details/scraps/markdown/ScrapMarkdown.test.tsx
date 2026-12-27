import React from "react";
import { render, screen } from "@testing-library/react";
import { ScrapMarkdown } from "./ScrapMarkdown";
import { IAction } from "../../../common/actions/IAction";

let notes: string | undefined;

vi.mock("../ScrapContext", () => ({
  useScrapContext: () => ({ notes, isEditMode: false, files: [] }),
}));

vi.mock("../../../../fileStorage/useFileUrls", () => ({
  useFileUrls: () => ({}),
}));

vi.mock("../../../../fileStorage/useUploadFile", () => ({
  useUploadFile: () => vi.fn(),
}));

vi.mock("./Markdown", () => ({ Markdown: () => null }));

vi.mock("../ScrapBody", () => ({
  ScrapBody: ({ actions }: { actions: IAction[] }) => (
    <div data-testid="actions">
      {actions.map((action) => action.label).join()}
    </div>
  ),
}));

describe("ScrapMarkdown", () => {
  it("offers to copy the notes", () => {
    notes = "Some notes";

    render(<ScrapMarkdown />);

    expect(screen.getByTestId("actions").textContent).toBe("Copy content");
  });

  it.each([undefined, "", " \n"])(
    "does not offer to copy blank notes (%j)",
    (blank) => {
      notes = blank;

      render(<ScrapMarkdown />);

      expect(screen.getByTestId("actions").textContent).toBe("");
    },
  );
});
