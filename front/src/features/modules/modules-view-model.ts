import type { ModuleRow } from "@/shared/api/modules";

export type ModulesState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "ready"; rows: ModuleRow[] };

export type ModulesSummary = {
    maxEvents: number;
    moduleCount: number;
    totalEvents: number;
};

export function summarizeModules(rows: readonly ModuleRow[]): ModulesSummary {
    let totalEvents = 0;
    let maxEvents = 0;
    for (const row of rows) {
        totalEvents += row.currentMonthEventCount;
        if (row.currentMonthEventCount > maxEvents) maxEvents = row.currentMonthEventCount;
    }
    return { maxEvents, moduleCount: rows.length, totalEvents };
}

export function sortRows(
    rows: readonly ModuleRow[],
    key: string,
    descending: boolean,
): ModuleRow[] {
    const direction = descending ? -1 : 1;
    return [...rows].sort((left, right) => {
        if (key === "name") {
            return direction * left.name.localeCompare(right.name, "ru");
        }
        if (key === "currentMonthEventCount") {
            return direction * (left.currentMonthEventCount - right.currentMonthEventCount);
        }
        return direction * (left.number - right.number);
    });
}

export function stateMessage(state: ModulesState): string {
    if (state.status === "error") return state.message;
    if (state.status === "loading") return "Загрузка модулей";
    return state.rows.length === 0 ? "Пока нет модулей" : "Данные загружены";
}
