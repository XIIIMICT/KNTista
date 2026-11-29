import { afterEach, describe, expect, test } from "bun:test";

import { ApiError, readApiError } from "../api-error";
import { fetchJson } from "../client";

const originalFetch = globalThis.fetch;

afterEach(() => {
    globalThis.fetch = originalFetch;
});

function mockFetch(handler: (input: string | URL | Request) => Promise<Response> | Response): void {
    globalThis.fetch = handler as typeof fetch;
}

describe("fetchJson", () => {
    test("parses a successful JSON response", async () => {
        mockFetch(() => Response.json({ ok: true }));
        await expect(fetchJson<{ ok: boolean }>("/api/health")).resolves.toEqual({ ok: true });
    });

    test("throws a typed ApiError for a failed response", async () => {
        mockFetch(() =>
            Response.json({ code: "unauthorized", message: "Нужно войти" }, { status: 401 }),
        );
        await expect(fetchJson("/api/modules")).rejects.toMatchObject({
            name: "ApiError",
            status: 401,
            code: "unauthorized",
            message: "Нужно войти",
        });
    });

    test("throws a typed ApiError for an invalid success body", async () => {
        mockFetch(() => new Response("not json", { status: 200 }));
        await expect(fetchJson("/api/modules")).rejects.toMatchObject({
            name: "ApiError",
            status: 200,
        });
    });

    test("turns a network failure into a Russian ApiError", async () => {
        mockFetch(() => {
            throw new TypeError("fetch failed");
        });
        await expect(fetchJson("/api/modules")).rejects.toMatchObject({
            name: "ApiError",
            status: 0,
        });
    });

    test("propagates abort so callers can stay quiet", async () => {
        mockFetch(() => {
            throw new DOMException("Aborted", "AbortError");
        });
        await expect(fetchJson("/api/modules")).rejects.toMatchObject({ name: "AbortError" });
    });

    test("readApiError handles a body with no message field", async () => {
        const error = await readApiError(Response.json({ detail: "Подробности" }, { status: 400 }));
        expect(error).toBeInstanceOf(ApiError);
        expect(error.message).toBe("Подробности");
    });
});
