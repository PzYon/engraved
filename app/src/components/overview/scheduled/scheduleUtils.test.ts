import {
  getDueSchedules,
  getScheduledEntityTitle,
  getScheduleDefinitionForUpsert,
} from "./scheduleUtils";
import { IEntity } from "../../../serverApi/IEntity";
import { IEntry } from "../../../serverApi/IEntry";
import { IJournal } from "../../../serverApi/IJournal";
import { IScrapEntry } from "../../../serverApi/IScrapEntry";
import { JournalType } from "../../../serverApi/JournalType";
import { IParsedDate } from "../../details/edit/parseDate";
import { ISchedule } from "../../../serverApi/ISchedule";

describe("getScheduleDefinitionForUpsert", () => {
  const journalId = "journal-1";
  const entryId = "entry-1";

  it("uses the date typed into the title when the title was edited", () => {
    const date = new Date(2030, 0, 1, 9, 0, 0);
    const parsedDate: IParsedDate = { input: "in 2h", date };

    const result = getScheduleDefinitionForUpsert(
      parsedDate,
      undefined,
      journalId,
      entryId,
    );

    expect(result.nextOccurrence).toEqual(date);
    expect(result.onClickUrl).toContain(journalId);
  });

  it("changes an existing schedule when a new date is typed", () => {
    const existing: ISchedule = {
      nextOccurrence: new Date(2030, 0, 1, 9, 0, 0).toISOString(),
    };
    const newDate = new Date(2031, 5, 15, 8, 0, 0);
    const parsedDate: IParsedDate = { input: "tomorrow", date: newDate };

    const result = getScheduleDefinitionForUpsert(
      parsedDate,
      existing,
      journalId,
      entryId,
    );

    expect(result.nextOccurrence).toEqual(newDate);
  });

  // This is the regression that auto-save introduced: saving without touching
  // the title must keep an already existing schedule instead of clearing it.
  it("preserves an existing schedule when the title was not touched", () => {
    const existing: ISchedule = {
      nextOccurrence: new Date(2030, 0, 1, 9, 0, 0).toISOString(),
      recurrence: { dateString: "every monday" },
    };

    const result = getScheduleDefinitionForUpsert(
      undefined,
      existing,
      journalId,
      entryId,
    );

    expect(result.nextOccurrence).toEqual(new Date(existing.nextOccurrence!));
    expect(result.recurrence).toEqual(existing.recurrence);
    expect(result.onClickUrl).toContain(journalId);
  });

  it("clears the schedule when nothing was typed and nothing exists", () => {
    const result = getScheduleDefinitionForUpsert(
      undefined,
      undefined,
      journalId,
      entryId,
    );

    expect(result.nextOccurrence).toBeNull();
    expect(result.onClickUrl).toBeNull();
  });

  it("does not preserve an existing schedule without a next occurrence", () => {
    const result = getScheduleDefinitionForUpsert(
      undefined,
      {},
      journalId,
      entryId,
    );

    expect(result.nextOccurrence).toBeNull();
  });

  it("keeps an existing schedule even when the title is edited without a date", () => {
    // editing the title to a non-date value must NOT remove the schedule - a
    // save can never remove a schedule, only the edit-schedule action can.
    const parsedDate: IParsedDate = { input: "groceries", text: "groceries" };
    const existing: ISchedule = {
      nextOccurrence: new Date(2030, 0, 1).toISOString(),
    };

    const result = getScheduleDefinitionForUpsert(
      parsedDate,
      existing,
      journalId,
      entryId,
    );

    expect(result.nextOccurrence).toEqual(new Date(existing.nextOccurrence!));
  });
});

describe("getDueSchedules", () => {
  const userId = "user-1";
  const now = new Date(2030, 0, 15, 12, 0, 0);

  const scheduledAt = (id: string, date: Date, forUser = userId): IEntity => ({
    id,
    schedules: { [forUser]: { nextOccurrence: date.toISOString() } },
  });

  const ids = (entities: IEntity[]) => entities.map((e) => e.id);

  it("returns passed schedules as overdue, including earlier today, earliest first", () => {
    const result = getDueSchedules(
      [
        scheduledAt("today", new Date(2030, 0, 15, 8, 0, 0)),
        scheduledAt("earlier", new Date(2030, 0, 10, 9, 0, 0)),
      ],
      userId,
      now,
    );

    expect(ids(result.overdue)).toEqual(["earlier", "today"]);
    expect(result.dueToday).toEqual([]);
  });

  it("returns schedules later today as due today", () => {
    const result = getDueSchedules(
      [scheduledAt("later", new Date(2030, 0, 15, 18, 0, 0))],
      userId,
      now,
    );

    expect(result.overdue).toEqual([]);
    expect(ids(result.dueToday)).toEqual(["later"]);
  });

  it("ignores future days, other users' schedules and unscheduled items", () => {
    const result = getDueSchedules(
      [
        scheduledAt("tomorrow", new Date(2030, 0, 16, 9, 0, 0)),
        scheduledAt("other", new Date(2030, 0, 10, 9, 0, 0), "other-user"),
        {},
      ],
      userId,
      now,
    );

    expect(result).toEqual({ overdue: [], dueToday: [] });
  });
});

describe("getScheduledEntityTitle", () => {
  const journals = [{ id: "j1", name: "Groceries", type: JournalType.Scraps }];

  it("uses the name of a journal", () => {
    const journal: IJournal = { name: "Habits", type: JournalType.Counter };

    expect(getScheduledEntityTitle(journal, journals)).toBe("Habits");
  });

  it("uses the title of a scrap", () => {
    const scrap = { title: "Buy milk", parentId: "j1" } as IScrapEntry;

    expect(getScheduledEntityTitle(scrap, journals)).toBe("Buy milk");
  });

  it("falls back to the notes and then the journal name of an entry", () => {
    const withNotes = { notes: "Some notes", parentId: "j1" } as IEntry;
    const withoutNotes = { parentId: "j1" } as IEntry;

    expect(getScheduledEntityTitle(withNotes, journals)).toBe("Some notes");
    expect(getScheduledEntityTitle(withoutNotes, journals)).toBe("Groceries");
  });
});
