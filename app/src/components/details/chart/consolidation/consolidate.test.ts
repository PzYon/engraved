import { consolidate } from "./consolidate";
import { ConsolidationKey } from "./ConsolidationKey";
import { GroupByTime } from "./GroupByTime";

import { IGaugeEntry } from "../../../../serverApi/IGaugeEntry";

describe("consolidate", () => {
  it("should group by month (1 entry)", () => {
    const entries: IGaugeEntry[] = [
      { value: 23, dateTime: createDate(2020, 1, 1) },
    ];

    const grouped = consolidate(entries, GroupByTime.Month);

    expect(grouped.length).toBe(1);

    const groupedEntry = grouped[0];
    expect(groupedEntry.entries.length).toBe(1);
    expect(groupedEntry.value).toBe(23);
    assertGroupKey(groupedEntry.groupKey, 2020, 1, 0);
  });

  it("should group by month (2 entries)", () => {
    const entries: IGaugeEntry[] = [
      { value: 20, dateTime: createDate(2020, 1, 1) },
      { value: 10, dateTime: createDate(2020, 1, 2) },
    ];

    const grouped = consolidate(entries, GroupByTime.Month);

    expect(grouped.length).toBe(1);

    const groupedEntry = grouped[0];
    expect(groupedEntry.entries.length).toBe(2);
    expect(groupedEntry.value).toBe(30);
    assertGroupKey(groupedEntry.groupKey, 2020, 1, 0);
  });

  it("should group by month (2 entries, different months)", () => {
    const entries: IGaugeEntry[] = [
      { value: 20, dateTime: createDate(2020, 1, 1) },
      { value: 10, dateTime: createDate(2020, 2, 1) },
    ];

    const grouped = consolidate(entries, GroupByTime.Month);

    expect(grouped.length).toBe(2);

    const firstGroupedEntry = grouped[0];
    expect(firstGroupedEntry.entries.length).toBe(1);
    expect(firstGroupedEntry.value).toBe(20);
    assertGroupKey(firstGroupedEntry.groupKey, 2020, 1, 0);

    const secondGroupedEntry = grouped[1];
    expect(secondGroupedEntry.entries.length).toBe(1);
    expect(secondGroupedEntry.value).toBe(10);
    assertGroupKey(secondGroupedEntry.groupKey, 2020, 2, 0);
  });

  it("should group by month (2 entries - first and last days of month)", () => {
    const entries: IGaugeEntry[] = [
      { value: 20, dateTime: createDate(2020, 3, 31) },
      { value: 10, dateTime: createDate(2020, 4, 1) },
    ];

    const grouped = consolidate(entries, GroupByTime.Month);

    expect(grouped.length).toBe(2);
  });

  it("should group by day (2 entries, same month)", () => {
    const entries: IGaugeEntry[] = [
      { value: 6, dateTime: createDate(2020, 6, 9) },
      { value: 7, dateTime: createDate(2020, 6, 10) },
    ];

    const grouped = consolidate(entries, GroupByTime.Day);

    expect(grouped.length).toBe(2);

    const firstGroupedEntry = grouped[0];
    expect(firstGroupedEntry.entries.length).toBe(1);
    expect(firstGroupedEntry.value).toBe(6);
    assertGroupKey(firstGroupedEntry.groupKey, 2020, 6, 9);

    const secondGroupedEntry = grouped[1];
    expect(secondGroupedEntry.entries.length).toBe(1);
    expect(secondGroupedEntry.value).toBe(7);
    assertGroupKey(secondGroupedEntry.groupKey, 2020, 6, 10);
  });

  it("should group by day (2 entries, same day, different month)", () => {
    const entries: IGaugeEntry[] = [
      { value: 10, dateTime: createDate(2020, 5, 3) },
      { value: 30, dateTime: createDate(2020, 6, 3) },
    ];

    const grouped = consolidate(entries, GroupByTime.Day);

    expect(grouped.length).toBe(2);

    const firstGroupedEntry = grouped[0];
    expect(firstGroupedEntry.entries.length).toBe(1);
    expect(firstGroupedEntry.value).toBe(10);
    assertGroupKey(firstGroupedEntry.groupKey, 2020, 5, 3);

    const secondGroupedEntry = grouped[1];
    expect(secondGroupedEntry.entries.length).toBe(1);
    expect(secondGroupedEntry.value).toBe(30);
    assertGroupKey(secondGroupedEntry.groupKey, 2020, 6, 3);
  });

  it("should group by week, from sunday to saturday", () => {
    const entries: IGaugeEntry[] = [
      { value: 1, dateTime: new Date(2026, 9, 3, 23, 59).toISOString() },
      { value: 2, dateTime: new Date(2026, 9, 4).toISOString() },
      { value: 3, dateTime: new Date(2026, 9, 10, 23, 59).toISOString() },
      { value: 4, dateTime: new Date(2026, 9, 11).toISOString() },
    ];

    const grouped = consolidate(entries, GroupByTime.Week);

    expect(grouped.map((g) => g.value)).toEqual([1, 5, 4]);
    assertGroupKey(grouped[0].groupKey, 2026, 9, 27);
    assertGroupKey(grouped[1].groupKey, 2026, 10, 4);
    assertGroupKey(grouped[2].groupKey, 2026, 10, 11);
  });

  it("should group by week across year boundary", () => {
    const entries: IGaugeEntry[] = [
      { value: 20, dateTime: new Date(2025, 11, 31).toISOString() },
      { value: 10, dateTime: new Date(2026, 0, 1).toISOString() },
    ];

    const grouped = consolidate(entries, GroupByTime.Week);

    expect(grouped.length).toBe(1);
    expect(grouped[0].value).toBe(30);
    assertGroupKey(grouped[0].groupKey, 2025, 12, 28);
  });

  // todo:
  // - add test for same days in different months (e.g. 1st july vs 1st aug)
});

function createDate(year: number, month: number, day: number): string {
  return `${year}-${ensureTrailingZero(month)}-${ensureTrailingZero(
    day,
  )}T00:00:00.0000000Z`;
}

function ensureTrailingZero(number: number): string {
  const numberAsString = number.toString();
  return numberAsString.length === 2 ? numberAsString : "0" + numberAsString;
}

function assertGroupKey(
  groupKey: ConsolidationKey,
  expectedYear: number,
  expectedMonth: number,
  expectedDay: number,
) {
  expect(groupKey.year).toBe(expectedYear);
  expect(groupKey.month).toBe(expectedMonth);
  expect(groupKey.day).toBe(expectedDay);
}
