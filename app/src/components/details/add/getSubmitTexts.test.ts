import { describe, expect, it } from "vitest";
import { ITimerEntry } from "../../../serverApi/ITimerEntry";
import { JournalType } from "../../../serverApi/JournalType";
import { getSubmitTexts } from "./getSubmitTexts";

const start = "2026-01-01T10:00:00Z";
const otherStart = "2026-01-01T09:00:00Z";
const end = "2026-01-01T11:00:00Z";

const running = { id: "1", startDate: start } as ITimerEntry;
const stopped = { id: "1", startDate: start, endDate: end } as ITimerEntry;

describe("getSubmitTexts", () => {
  it.each([
    ["new timer", undefined, undefined, undefined, "Start"],
    ["new timer with dates", undefined, start, end, "Add entry"],
    ["running timer with end date", running, start, end, "Stop"],
    ["running timer without end date", running, start, undefined, "Stop"],
    [
      "running timer, moved start",
      running,
      otherStart,
      undefined,
      "Update entry",
    ],
    ["stopped timer", stopped, start, end, "Update entry"],
  ])("%s", (_, entry, startDate, endDate, expected) => {
    expect(
      getSubmitTexts(JournalType.Timer, entry, startDate, endDate).label,
    ).toBe(expected);
  });

  it("should not talk about timers for other journals", () => {
    expect(
      getSubmitTexts(JournalType.Counter, undefined, undefined, undefined)
        .label,
    ).toBe("Add entry");
  });
});
