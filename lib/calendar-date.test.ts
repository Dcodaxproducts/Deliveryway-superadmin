import assert from "node:assert/strict";
import { describe, it } from "node:test";

// @ts-expect-error Node executes this TypeScript test directly.
import { calendarDateToNextUtcIso, calendarDateToUtcIso, compareCalendarDates, formatPeriodDate, normalizeCalendarDateInput, parseCalendarDate } from "./calendar-date.ts";

describe("calendar dates", () => {
  it("accepts valid ranges, same days, and leap days", () => {
    for (const [from, to] of [
      ["2026-08-01", "2026-12-31"],
      ["2026-12-01", "2026-12-31"],
      ["2026-12-31", "2026-12-31"],
      ["2024-02-29", "2024-02-29"],
    ]) {
      assert.ok(parseCalendarDate(from));
      assert.ok(parseCalendarDate(to));
      assert.ok((compareCalendarDates(from, to) ?? 1) <= 0);
    }
  });

  it("rejects malformed and impossible dates", () => {
    for (const value of [
      "08/01/2026",
      "2026/08/01",
      "2026-2-29",
      "2026-02-29",
      "2026-04-31",
      "2026-13-01",
      "2026-00-01",
      "2026-01-00",
      "",
    ]) {
      assert.equal(parseCalendarDate(value), null);
    }
  });

  it("distinguishes actual reversal from equal and ascending ranges", () => {
    assert.equal(compareCalendarDates("2026-12-31", "2026-12-01"), 1);
    assert.equal(compareCalendarDates("2026-08-01", "2026-12-31"), -1);
    assert.equal(compareCalendarDates("2026-12-31", "2026-12-31"), 0);
    assert.equal(compareCalendarDates("08/01/2026", "2026-12-31"), null);
  });

  it("normalizes browser-parsed localized controls without using locale text", () => {
    assert.equal(
      normalizeCalendarDateInput(
        "08/01/2026",
        new Date("2026-08-01T00:00:00.000Z"),
      ),
      "2026-08-01",
    );
    assert.equal(
      normalizeCalendarDateInput(
        "31.12.2026",
        new Date("2026-12-31T00:00:00.000Z"),
      ),
      "2026-12-31",
    );
    assert.equal(normalizeCalendarDateInput("not-a-date", null), null);
  });

  it("creates UTC start-inclusive and end-exclusive API instants", () => {
    assert.equal(
      calendarDateToUtcIso("2026-08-01"),
      "2026-08-01T00:00:00.000Z",
    );
    assert.equal(
      calendarDateToNextUtcIso("2026-12-31"),
      "2027-01-01T00:00:00.000Z",
    );
    assert.equal(
      calendarDateToNextUtcIso("2024-02-29"),
      "2024-03-01T00:00:00.000Z",
    );
  });

  it("is independent of runtime timezone and display locale", () => {
    const originalTimezone = process.env.TZ;
    try {
      for (const timezone of [
        "Pacific/Kiritimati",
        "America/Los_Angeles",
        "Europe/Berlin",
        "Asia/Karachi",
      ]) {
        process.env.TZ = timezone;
        assert.equal(
          calendarDateToUtcIso("2026-08-01"),
          "2026-08-01T00:00:00.000Z",
        );
        assert.match(formatPeriodDate("2026-08-01", "en-US") ?? "", /Aug/);
        assert.match(formatPeriodDate("2026-08-01", "de-DE") ?? "", /Aug/);
      }
    } finally {
      if (originalTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimezone;
    }
  });
});
