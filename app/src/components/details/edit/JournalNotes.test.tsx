import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { JournalNotes } from "./JournalNotes";
import { IJournal } from "../../../serverApi/IJournal";
import { IAction } from "../../common/actions/IAction";

vi.mock(
  "../../../serverApi/reactQuery/mutations/useEditJournalMutation",
  () => ({ useEditJournalMutation: () => ({ mutateAsync: vi.fn() }) }),
);

vi.mock("../../common/RichTextEditor", () => ({
  RichTextEditor: ({ editModeActions }: { editModeActions: IAction[] }) =>
    editModeActions.map((a) => (
      <button key={a.key} onClick={a.onClick}>
        {a.label}
      </button>
    )),
}));

vi.mock("../scraps/markdown/Markdown", () => ({
  Markdown: ({ value }: { value: string }) => <div>{value}</div>,
}));

const close = vi.fn();

describe("JournalNotes", () => {
  beforeEach(() => close.mockClear());

  it("should close when cancelling without any notes", () => {
    render(<JournalNotes journal={{ id: "1" } as IJournal} close={close} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(close).toHaveBeenCalledOnce();
  });

  it("should show the notes when cancelling with existing notes", () => {
    const journal = { id: "1", notes: "my notes" } as IJournal;
    render(<JournalNotes journal={journal} close={close} />);
    fireEvent.click(screen.getByText("my notes"), { detail: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(close).not.toHaveBeenCalled();
    expect(screen.getByText("my notes")).toBeDefined();
  });
});
