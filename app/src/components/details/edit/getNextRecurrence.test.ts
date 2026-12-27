import { getNextRecurrence } from "./getNextRecurrence";

const sunday = new Date(2026, 11, 27, 9, 0);

describe("getNextRecurrence", () => {
  it.each([
    {
      name: "skips the upcoming weekday when completed early",
      dateString: "tue",
      occurrence: new Date(2026, 11, 29, 12, 0),
      expected: new Date(2027, 0, 5, 12, 0),
    },
    {
      name: "skips the upcoming weekday with time when completed early",
      dateString: "tue at 10:00",
      occurrence: new Date(2026, 11, 29, 10, 0),
      expected: new Date(2027, 0, 5, 10, 0),
    },
    {
      name: "keeps moving forward when completed early repeatedly",
      dateString: "tue at 10:00",
      occurrence: new Date(2027, 0, 5, 10, 0),
      expected: new Date(2027, 0, 12, 10, 0),
    },
    {
      name: "skips today's time when completed earlier the same day",
      dateString: "10:00",
      occurrence: new Date(2026, 11, 27, 10, 0),
      expected: new Date(2026, 11, 28, 10, 0),
    },
    {
      name: "skips to next year for a yearly date",
      dateString: "jan 5",
      occurrence: new Date(2027, 0, 5, 12, 0),
      expected: new Date(2028, 0, 5, 12, 0),
    },
    {
      name: "counts intervals from now when completed early",
      dateString: "2 weeks",
      occurrence: new Date(2026, 11, 30, 8, 0),
      expected: new Date(2027, 0, 10, 9, 0),
    },
    {
      name: "counts intervals from now when overdue",
      dateString: "2 weeks",
      occurrence: new Date(2026, 11, 20, 8, 0),
      expected: new Date(2027, 0, 10, 9, 0),
    },
    {
      name: "uses the next upcoming weekday when overdue",
      dateString: "tue at 10:00",
      occurrence: new Date(2026, 11, 15, 10, 0),
      expected: new Date(2026, 11, 29, 10, 0),
    },
  ])("$name", ({ dateString, occurrence, expected }) => {
    expect(
      getNextRecurrence(
        {
          nextOccurrence: occurrence.toISOString(),
          recurrence: { dateString },
        },
        sunday,
      ),
    ).toEqual(expected);
  });

  it("returns undefined without recurrence", () => {
    expect(
      getNextRecurrence({ nextOccurrence: sunday.toISOString() }, sunday),
    ).toBeUndefined();
  });
});
