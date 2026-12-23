import { lastDayOfMonth } from "date-fns";
import { DateFilterConfig } from "../edit/DateFilterConfig";
import {
  createDateConditions,
  createNextDateConditions,
} from "./createDateConditions";
import { DateRange } from "./DateRange";

describe("createNextDateConditions", () => {
  describe("month", () => {
    const monthConfig: DateFilterConfig = {
      dateType: "range",
      value: DateRange.Month,
    };

    const january = 0;
    const december = 11;
    const allMonths = Array.from({ length: 12 }, (_, month) => month);

    function getMonth(year: number, month: number) {
      const from = new Date(year, month, 1);
      return { from, to: lastDayOfMonth(from) };
    }

    it.each(allMonths)(
      "should go to the previous month from month %i",
      (month) => {
        const result = createNextDateConditions(
          "previous",
          monthConfig,
          getMonth(2026, month),
        );

        expect(result).toEqual(
          month === january
            ? getMonth(2025, december)
            : getMonth(2026, month - 1),
        );
      },
    );

    it.each(allMonths)("should go to the next month from month %i", (month) => {
      const result = createNextDateConditions(
        "next",
        monthConfig,
        getMonth(2026, month),
      );

      expect(result).toEqual(
        month === december
          ? getMonth(2027, january)
          : getMonth(2026, month + 1),
      );
    });

    it("should go from march to february in a leap year", () => {
      const result = createNextDateConditions(
        "previous",
        monthConfig,
        getMonth(2028, 2),
      );

      expect(result).toEqual({
        from: new Date(2028, 1, 1),
        to: new Date(2028, 1, 29),
      });
    });
  });

  describe("week", () => {
    const weekConfig: DateFilterConfig = {
      dateType: "range",
      value: DateRange.Week,
    };

    const mondayToSunday = createDateConditions(
      weekConfig,
      new Date(2026, 9, 6),
    );

    it("should go to the next week", () => {
      const result = createNextDateConditions(
        "next",
        weekConfig,
        mondayToSunday,
      );

      expect(result).toEqual({
        from: new Date(2026, 9, 12),
        to: new Date(2026, 9, 18),
      });
    });

    it("should go to the previous week", () => {
      const result = createNextDateConditions(
        "previous",
        weekConfig,
        mondayToSunday,
      );

      expect(result).toEqual({
        from: new Date(2026, 8, 28),
        to: new Date(2026, 9, 4),
      });
    });
  });

  describe("custom", () => {
    const customConfig: DateFilterConfig = {
      dateType: "range",
      value: DateRange.Custom,
    };

    it("should go to the days following the range", () => {
      const result = createNextDateConditions("next", customConfig, {
        from: new Date(2026, 9, 1),
        to: new Date(2026, 9, 7),
      });

      expect(result).toEqual({
        from: new Date(2026, 9, 8),
        to: new Date(2026, 9, 14),
      });
    });

    it("should go to the days preceding the range", () => {
      const result = createNextDateConditions("previous", customConfig, {
        from: new Date(2026, 9, 1),
        to: new Date(2026, 9, 7),
      });

      expect(result).toEqual({
        from: new Date(2026, 8, 24),
        to: new Date(2026, 8, 30),
      });
    });

    it("should move a range of a single day by one day", () => {
      const result = createNextDateConditions("next", customConfig, {
        from: new Date(2026, 9, 5),
        to: new Date(2026, 9, 5),
      });

      expect(result).toEqual({
        from: new Date(2026, 9, 6),
        to: new Date(2026, 9, 6),
      });
    });
  });

  describe("year", () => {
    const yearConfig: DateFilterConfig = {
      dateType: "range",
      value: DateRange.Year,
    };

    const year2026 = createDateConditions(yearConfig, new Date(2026, 9, 6));

    it("should go to the next year", () => {
      const result = createNextDateConditions("next", yearConfig, year2026);

      expect(result).toEqual({
        from: new Date(2027, 0, 1),
        to: new Date(2027, 11, 31),
      });
    });

    it("should go to the previous year", () => {
      const result = createNextDateConditions("previous", yearConfig, year2026);

      expect(result).toEqual({
        from: new Date(2025, 0, 1),
        to: new Date(2025, 11, 31),
      });
    });
  });

  describe("relative", () => {
    const lastSevenDays: DateFilterConfig = { dateType: "relative", value: 7 };

    const current = {
      from: new Date(2026, 9, 1),
      to: new Date(2026, 9, 8),
    };

    it("should continue where the range ends", () => {
      const result = createNextDateConditions("next", lastSevenDays, current);

      expect(result).toEqual({
        from: new Date(2026, 9, 8),
        to: new Date(2026, 9, 15),
      });
    });

    it("should end where the range starts", () => {
      const result = createNextDateConditions(
        "previous",
        lastSevenDays,
        current,
      );

      expect(result).toEqual({
        from: new Date(2026, 8, 24),
        to: new Date(2026, 9, 1),
      });
    });
  });

  describe("all", () => {
    it.each(["previous", "next"] as const)(
      "should have no conditions when going to %s",
      (direction) => {
        const result = createNextDateConditions(
          direction,
          { dateType: "range", value: DateRange.All },
          {},
        );

        expect(result).toEqual({});
      },
    );
  });
});

describe("createDateConditions", () => {
  const date = new Date(2026, 9, 6, 14, 30);

  it("should go back the configured number of whole days for a relative filter", () => {
    const result = createDateConditions(
      { dateType: "relative", value: 7 },
      date,
    );

    expect(result).toEqual({
      from: new Date(2026, 8, 29),
      to: new Date(2026, 9, 6),
    });
  });

  it("should not depend on the time of day for a relative filter", () => {
    const lastSevenDays: DateFilterConfig = { dateType: "relative", value: 7 };

    expect(
      createDateConditions(lastSevenDays, new Date(2026, 9, 6, 0, 0, 1)),
    ).toEqual(
      createDateConditions(lastSevenDays, new Date(2026, 9, 6, 23, 59, 59)),
    );
  });

  it.each([
    ["monday", new Date(2026, 9, 5)],
    ["tuesday", date],
    ["sunday", new Date(2026, 9, 11, 23, 59)],
  ])("should cover the week from monday to sunday on a %s", (_, day) => {
    const result = createDateConditions(
      { dateType: "range", value: DateRange.Week },
      day,
    );

    expect(result).toEqual({
      from: new Date(2026, 9, 5),
      to: new Date(2026, 9, 11),
    });
  });

  it("should cover the whole month", () => {
    const result = createDateConditions(
      { dateType: "range", value: DateRange.Month },
      date,
    );

    expect(result).toEqual({
      from: new Date(2026, 9, 1),
      to: new Date(2026, 9, 31),
    });
  });

  it("should cover the whole year", () => {
    const result = createDateConditions(
      { dateType: "range", value: DateRange.Year },
      date,
    );

    expect(result).toEqual({
      from: new Date(2026, 0, 1),
      to: new Date(2026, 11, 31),
    });
  });

  it.each([DateRange.Custom, DateRange.All])(
    "should have no conditions for range %i",
    (range) => {
      const result = createDateConditions(
        { dateType: "range", value: range },
        date,
      );

      expect(result).toEqual({});
    },
  );
});
