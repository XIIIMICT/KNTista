import { afterEach, describe, expect, test } from "bun:test";

import { ApiError } from "../api-error";
import { fetchEventStats, parseModuleRows } from "../modules";

const originalFetch = globalThis.fetch;

afterEach(() => {
    globalThis.fetch = originalFetch;
});

const row = {
    currentMonthEventCount: 3,
    id: "f5050daa-2e61-4f4f-adda-28cea31608ce",
    name: "Профбюро",
    number: 1,
};

describe("parseModuleRows", () => {
    test("accepts a valid list", () => {
        expect(parseModuleRows([row])).toEqual([row]);
    });

    test.each([
        null,
        {},
        [null],
        [{ ...row, id: 4 }],
        [{ ...row, name: undefined }],
        [{ ...row, number: "1" }],
        [{ ...row, currentMonthEventCount: Number.NaN }],
    ])("rejects malformed payload %#", (payload) => {
        expect(() => parseModuleRows(payload)).toThrow(ApiError);
    });
});

describe("fetchEventStats", () => {
    test("sends the bearer token and target URL", async () => {
        let seenUrl = "";
        let seenAuthorization = "";
        globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
            seenUrl = String(input);
            seenAuthorization = new Headers(init?.headers).get("authorization") ?? "";
            return Promise.resolve(Response.json([row]));
        }) as unknown as typeof fetch;

        await expect(fetchEventStats("Bearer jwt")).resolves.toEqual([row]);
        expect(seenUrl).toContain("/api/v1/modules/event-stats");
        expect(seenAuthorization).toBe("Bearer jwt");
    });

    test("propagates backend errors", async () => {
        globalThis.fetch = (() =>
            Promise.resolve(
                Response.json({ message: "Доступ запрещён" }, { status: 403 }),
            )) as unknown as typeof fetch;
        await expect(fetchEventStats()).rejects.toMatchObject({ status: 403 });
    });
});
