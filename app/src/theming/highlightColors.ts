type HighlightColor = "green" | "yellow" | "red";

interface IHighlightColors {
  background: string;
  text: string;
}

// Used for schedule urgency: red = overdue, yellow = due today,
// green = due within the next two days. The backgrounds apply to the schedule
// pills of list items and to the due schedule bubbles; the text colors only
// to the bubbles, as the pills' text keeps its own colors.
export const highlightColors: Record<HighlightColor, IHighlightColors> = {
  green: { background: "lightgreen", text: "#000000" },
  yellow: { background: "#ffff8f", text: "#000000" },
  red: { background: "#fbceb1", text: "#000000" },
};
