/**
 * Canonical Russian month names. A fixed reference year (2020 is a leap year)
 * keeps `setMonth` overflow from changing the result (AUDIT R-01).
 */
export const MONTH_NAMES: readonly string[] = Array.from({ length: 12 }, (_, month) =>
    new Date(2020, month, 1).toLocaleString("ru-RU", { month: "long" }),
);

/** @param month 1-based month number. */
export function getMonthName(month: number): string {
    return MONTH_NAMES[month - 1] ?? "";
}

/** Title-cased variant used in the downloaded report filename. */
export function getCapitalizedMonthName(month: number): string {
    const name = getMonthName(month);
    return name.length > 0 ? name[0].toUpperCase() + name.slice(1) : name;
}

export function getMonthStart(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function getEarliestDate(dates: Date[]) {
    if (dates.length === 0) {
        throw new Error("Event has no start dates");
    }
    return dates.reduce((min, date) => (date < min ? date : min), dates[0]);
}

/** Interval intersection: an event counts if it overlapped the range at all. */
export function isEventWithinRange(
    startDates: Date[],
    endDate: Date | null | undefined,
    rangeStart: Date,
    rangeEnd: Date,
) {
    if (startDates.length === 0) {
        return false;
    }
    const earliestStart = getEarliestDate(startDates);
    return earliestStart <= rangeEnd && (endDate == null || endDate >= rangeStart);
}

/** Both bounds are checked: future events must not inflate current-month stats. */
export function isEventActiveInCurrentMonth(
    startDates: Date[],
    endDate: Date | null | undefined,
    now = new Date(),
) {
    if (startDates.length === 0) {
        return false;
    }
    const currentMonth = getMonthStart(now);
    const startMonth = getMonthStart(getEarliestDate(startDates));
    const endMonth = endDate ? getMonthStart(endDate) : null;

    return currentMonth >= startMonth && (endMonth === null || currentMonth <= endMonth);
}
