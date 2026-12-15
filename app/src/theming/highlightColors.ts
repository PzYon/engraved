import { textColor } from "./engravedTheme";

export type HighlightColor = "green" | "yellow" | "red";

interface IHighlightColors {
  background: string;
  text: string;
}

// Used for schedule urgency: red = overdue, yellow = due today,
// green = due within the next two days.
export const highlightColors: Record<HighlightColor, IHighlightColors> = {
  green: { background: "lightgreen", text: textColor },
  yellow: { background: "#ffff8f", text: textColor },
  red: { background: "#fbceb1", text: textColor },
};
