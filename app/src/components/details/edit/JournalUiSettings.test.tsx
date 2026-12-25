import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { JournalUiSettings } from "./JournalUiSettings";

it.each([
  ["Scales Y-min", { min: undefined, max: 10 }],
  ["Scales Y-max", { min: 5, max: undefined }],
])("should unset %s when it is cleared", (label, expected) => {
  const onChange = vi.fn();
  render(
    <JournalUiSettings
      uiSettings={{ fixedScales: { min: 5, max: 10 } }}
      onChange={onChange}
    />,
  );

  fireEvent.change(screen.getByLabelText(label), { target: { value: "" } });

  expect(onChange).toHaveBeenCalledWith({ fixedScales: expected });
});
