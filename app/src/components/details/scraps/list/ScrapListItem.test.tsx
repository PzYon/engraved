import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ListItemCollection } from "./ListItemCollection";
import { ScrapListItem } from "./ScrapListItem";

vi.mock("../../../common/actions/ActionIconButtonGroup", () => ({
  ActionIconButtonGroup: () => null,
}));

const List: React.FC<{ labels: string[] }> = ({ labels }) => {
  const [, setItems] = useState<unknown>();
  const [collection] = useState(
    () =>
      new ListItemCollection(
        labels.map((label) => ({ label, depth: 0, isCompleted: false })),
        setItems,
      ),
  );

  return collection.items.map((item, index) => (
    <ScrapListItem
      key={collection.getReactKey(index)}
      listItemsCollection={collection}
      index={index}
      listItem={item}
      isEditMode={true}
      onChange={(updatedItem) => collection.updateItem(index, updatedItem)}
    />
  ));
};

function getTextbox(index: number): HTMLTextAreaElement {
  return screen.getAllByRole<HTMLTextAreaElement>("textbox")[index];
}

describe("ScrapListItem", () => {
  // The next key can be pressed before any timeout has run, so the cursor has
  // to be in place by the time the event has been handled.
  it.each(["Backspace", "ArrowUp"])(
    "should have the cursor at the end of the previous item right after %s",
    (key) => {
      render(<List labels={["ABC", "", "GHI"]} />);

      const previous = getTextbox(0);
      previous.setSelectionRange(0, 0);

      const isDefaultAllowed = fireEvent.keyDown(getTextbox(1), { key });

      expect(document.activeElement).toBe(previous);
      expect(previous.selectionStart).toBe(3);
      expect(previous.selectionEnd).toBe(3);

      // or the browser would apply the key to the previous item as well
      expect(isDefaultAllowed).toBe(false);
    },
  );
});
