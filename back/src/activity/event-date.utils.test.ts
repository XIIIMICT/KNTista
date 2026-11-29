import { describe, expect, test } from "bun:test";

import {
    getCapitalizedMonthName,
    getMonthName,
    isEventActiveInCurrentMonth,
    isEventWithinRange,
} from "./event-date.utils";

const date = (year: number, month: number, day = 1) => new Date(year, month - 1, day);

describe("month names", () => {
    test("February never overflows into March regardless of today's date", () => {
        expect(getMonthName(2)).toBe("февраль");
        expect(getMonthName(3)).toBe("март");
        expect(getMonthName(12)).toBe("декабрь");
        expect(getMonthName(13)).toBe("");
    });

    test("capitalized variant is derived from the same source", () => {
        expect(getCapitalizedMonthName(2)).toBe("Февраль");
        expect(getCapitalizedMonthName(9)).toBe("Сентябрь");
    });
});

describe("isEventWithinRange", () => {
    const february = { start: date(2026, 2, 1), end: date(2026, 2, 28) };

    test("multi-month event overlaps an intermediate month (AUDIT §7.2)", () => {
        expect(
            isEventWithinRange([date(2026, 1, 20)], date(2026, 3, 5), february.start, february.end),
        ).toBe(true);
    });

    test("event that starts before the range and never ends overlaps it", () => {
        expect(isEventWithinRange([date(2025, 12, 1)], null, february.start, february.end)).toBe(
            true,
        );
    });

    test("event starting after the range is excluded", () => {
        expect(
            isEventWithinRange([date(2026, 3, 1)], date(2026, 3, 10), february.start, february.end),
        ).toBe(false);
    });

    test("event that ended before the range is excluded", () => {
        expect(
            isEventWithinRange(
                [date(2025, 12, 1)],
                date(2026, 1, 31),
                february.start,
                february.end,
            ),
        ).toBe(false);
    });

    test("boundaries touch: start equals rangeEnd, end equals rangeStart", () => {
        expect(isEventWithinRange([date(2026, 2, 28)], null, february.start, february.end)).toBe(
            true,
        );
        expect(
            isEventWithinRange([date(2026, 1, 1)], date(2026, 2, 1), february.start, february.end),
        ).toBe(true);
    });

    test("earliest of several start dates is used", () => {
        expect(
            isEventWithinRange(
                [date(2026, 4, 1), date(2026, 1, 15)],
                date(2026, 1, 20),
                february.start,
                february.end,
            ),
        ).toBe(false);
    });

    test("event without start dates is never in range", () => {
        expect(isEventWithinRange([], null, february.start, february.end)).toBe(false);
    });
});

describe("isEventActiveInCurrentMonth", () => {
    const now = date(2026, 11, 29);

    test("future event is not active in the current month (AUDIT §7.1)", () => {
        expect(isEventActiveInCurrentMonth([date(2027, 1, 10)], date(2027, 3, 1), now)).toBe(false);
        expect(isEventActiveInCurrentMonth([date(2027, 1, 10)], null, now)).toBe(false);
    });

    test("past finished event is not active", () => {
        expect(isEventActiveInCurrentMonth([date(2026, 9, 1)], date(2026, 10, 5), now)).toBe(false);
    });

    test("event spanning the current month is active", () => {
        expect(isEventActiveInCurrentMonth([date(2026, 10, 20)], date(2026, 12, 5), now)).toBe(
            true,
        );
    });

    test("open-ended event that started earlier is active", () => {
        expect(isEventActiveInCurrentMonth([date(2025, 1, 1)], null, now)).toBe(true);
    });

    test("same-month boundaries are inclusive", () => {
        expect(isEventActiveInCurrentMonth([date(2026, 11, 30)], date(2026, 11, 30), now)).toBe(
            true,
        );
    });

    test("event without start dates is not active", () => {
        expect(isEventActiveInCurrentMonth([], null, now)).toBe(false);
    });
});
