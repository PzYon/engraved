export type HighlightColor = "green" | "yellow" | "red";

interface IHighlightColors {
  background: string;
  text: string;
}

// Used for schedule urgency (red = overdue, yellow = due today, green = due
// within the next two days), both in the schedule pills of list items and in
// the due schedule bubbles.
export const highlightColors: Record<HighlightColor, IHighlightColors> = {
  green: { background: "#2bff88", text: "#0b2a36" },
  yellow: { background: "#fff200", text: "#0b2a36" },
  red: { background: "#ff1493", text: "#ffffff" },
};
