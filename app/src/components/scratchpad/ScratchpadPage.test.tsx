import React from "react";
import { render, screen } from "@testing-library/react";
import { ScratchpadPage } from "./ScratchpadPage";
import { IAction } from "../common/actions/IAction";

let content: string;

vi.mock("./useScratchpad", () => ({
  useScratchpad: () => ({ isLoaded: true, content }),
}));

vi.mock("../layout/pages/Page", () => ({
  Page: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("../common/RichTextEditor", () => ({ RichTextEditor: () => null }));

vi.mock("../details/scraps/markdown/Markdown", () => ({
  Markdown: () => null,
}));

vi.mock("../overview/ListItemFooterRow", () => ({
  ListItemFooterRow: ({ actions }: { actions: IAction[] }) =>
    actions.map((action) => <span key={action.key}>{action.label}</span>),
}));

describe("ScratchpadPage", () => {
  it("offers to copy the content", () => {
    content = "Remember the milk";

    render(<ScratchpadPage />);

    expect(screen.queryByText("Copy content")).not.toBeNull();
  });

  it.each(["", " \n"])("does not offer to copy blank content (%j)", (blank) => {
    content = blank;

    render(<ScratchpadPage />);

    expect(screen.queryByText("Delete")).not.toBeNull();
    expect(screen.queryByText("Copy content")).toBeNull();
  });
});
