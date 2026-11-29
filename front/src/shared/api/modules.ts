import { apiBasePath, apiOrigin } from "@/shared/config";

import { ApiError } from "./api-error";
import { fetchJson } from "./client";

/**
 * The OpenAPI exporter does not declare a response DTO for the inherited
 * /modules/event-stats route yet. Keep this boundary type local and validate
 * every field at runtime; replace it with the generated type when the backend
 * publishes the schema.
 */
export type ModuleRow = {
    currentMonthEventCount: number;
    id: string;
    name: string;
    number: number;
};

/** Runtime shape check at the boundary. Compile-time types alone do not validate JSON. */
export function parseModuleRows(value: unknown): ModuleRow[] {
    if (!Array.isArray(value)) {
        throw new ApiError(502, "Сервер вернул неожиданный формат данных модулей.");
    }
    return value.map((item) => {
        if (
            typeof item !== "object" ||
            item === null ||
            Array.isArray(item) ||
            typeof item.id !== "string" ||
            typeof item.name !== "string" ||
            typeof item.number !== "number" ||
            !Number.isFinite(item.number) ||
            typeof item.currentMonthEventCount !== "number" ||
            !Number.isFinite(item.currentMonthEventCount)
        ) {
            throw new ApiError(502, "Сервер вернул некорректную запись модуля.");
        }
        return {
            currentMonthEventCount: item.currentMonthEventCount,
            id: item.id,
            name: item.name,
            number: item.number,
        };
    });
}

export async function fetchEventStats(
    authorization?: string | undefined,
    signal?: AbortSignal,
): Promise<ModuleRow[]> {
    const headers = new Headers({ accept: "application/json" });
    if (authorization) headers.set("authorization", authorization);
    const init: RequestInit = { headers };
    if (signal) init.signal = signal;
    const url = `${apiOrigin()}${apiBasePath()}/modules/event-stats`;
    return parseModuleRows(await fetchJson<unknown>(url, init));
}
