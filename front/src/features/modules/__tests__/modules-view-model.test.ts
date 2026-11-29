import { describe, expect, test } from "bun:test";

import type { ModuleRow } from "@/shared/api/modules";

import { sortRows, stateMessage, summarizeModules } from "../modules-view-model";

const rows: ModuleRow[] = [
    { currentMonthEventCount: 5, id: "a", name: "Ячейка", number: 2 },
    { currentMonthEventCount: 1, id: "b", name: "Актив", number: 1 },
    { currentMonthEventCount: 9, id: "c", name: "Бюро", number: 3 },
];

describe("summarizeModules", () => {
    test("counts modules, sums events and finds the busiest module", () => {
        expect(summarizeModules(rows)).toEqual({
            maxEvents: 9,
            moduleCount: 3,
            totalEvents: 15,
        });
    });

    test("an empty list produces zero metrics", () => {
        expect(summarizeModules([])).toEqual({ maxEvents: 0, moduleCount: 0, totalEvents: 0 });
    });
});

describe("sortRows", () => {
    test("sorts by number in both directions without mutating the input", () => {
        expect(sortRows(rows, "number", false).map((row) => row.number)).toEqual([1, 2, 3]);
        expect(sortRows(rows, "number", true).map((row) => row.number)).toEqual([3, 2, 1]);
        expect(rows.map((row) => row.number)).toEqual([2, 1, 3]);
    });

    test("sorts by event count and Russian name", () => {
        expect(sortRows(rows, "currentMonthEventCount", true)[0]?.id).toBe("c");
        expect(sortRows(rows, "name", false)[0]?.id).toBe("b");
    });

    test("an unknown key falls back to the module number", () => {
        expect(sortRows(rows, "unknown", false)[0]?.id).toBe("b");
    });
});

describe("stateMessage", () => {
    test("names every data region state", () => {
        expect(stateMessage({ status: "loading" })).toBe("Загрузка модулей");
        expect(stateMessage({ status: "error", message: "Сбой" })).toBe("Сбой");
        expect(stateMessage({ status: "ready", rows: [] })).toBe("Пока нет модулей");
        expect(stateMessage({ status: "ready", rows })).toBe("Данные загружены");
    });
});
