import { describe, expect, test } from "bun:test";

import {
    buildTargetUrl,
    forwardRequestHeaders,
    forwardResponseHeaders,
    isSafePath,
    proxyError,
} from "../proxy";

describe("isSafePath", () => {
    for (const path of [
        ["modules", "event-stats"],
        ["auth", "sign-in"],
    ]) {
        test(`accepts ${path.join("/")}`, () => {
            expect(isSafePath(path)).toBe(true);
        });
    }

    for (const path of [
        [],
        ["modules", "..", "secret"],
        ["modules", "."],
        ["modules", "a/b"],
        ["modules", "a\\b"],
        ["modules", ""],
    ]) {
        test(`rejects ${JSON.stringify(path)}`, () => {
            expect(isSafePath(path)).toBe(false);
        });
    }
});

describe("buildTargetUrl", () => {
    test("joins origin, prefix, path and query once", () => {
        expect(
            buildTargetUrl("http://back:3000/", "/api/v1", ["modules", "event-stats"], "?a=1"),
        ).toBe("http://back:3000/api/v1/modules/event-stats?a=1");
    });

    test("accepts a search string without the leading question mark", () => {
        expect(buildTargetUrl("http://back:3000", "/api/v1", ["modules"], "x=1")).toBe(
            "http://back:3000/api/v1/modules?x=1",
        );
    });
});

describe("header forwarding", () => {
    test("forwards only the allowlisted request headers", () => {
        const source = new Headers({
            cookie: "session=1",
            host: "evil.example",
            origin: "http://localhost:3000",
        });
        const target = new Headers();
        forwardRequestHeaders(source, target);
        expect(target.get("cookie")).toBe("session=1");
        expect(target.get("origin")).toBe("http://localhost:3000");
        expect(target.get("host")).toBeNull();
    });

    test("keeps every set-cookie value from the backend", () => {
        const source = new Headers();
        source.append("set-cookie", "a=1; Path=/");
        source.append("set-cookie", "b=2; Path=/");
        source.set("content-type", "application/json");
        const target = new Headers();
        forwardResponseHeaders(source, target);
        expect(target.getSetCookie()).toEqual(["a=1; Path=/", "b=2; Path=/"]);
        expect(target.get("content-type")).toBe("application/json");
    });

    test("proxyError is a JSON 502 without backend details", async () => {
        const error = proxyError();
        expect(error.status).toBe(502);
        await expect(error.json()).resolves.toEqual({
            code: "backend_unavailable",
            message: "Сервер временно недоступен. Попробуйте позже.",
        });
    });
});
