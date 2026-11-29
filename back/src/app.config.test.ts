import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import appConfig, { isAuthEnabled } from "./app.config";

const original = { ...process.env };

beforeEach(() => {
    process.env.PORT = "3000";
    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/kntista";
    delete process.env.AUTH_ENABLED;
    delete process.env.JWT_SECRET;
    delete process.env.CORS_ORIGINS;
});

afterEach(() => {
    process.env = { ...original };
});

describe("appConfig", () => {
    test("auth is enabled by default and then requires a 32-byte JWT key", () => {
        expect(isAuthEnabled()).toBe(true);
        expect(() => appConfig()).toThrow();
        process.env.JWT_SECRET = "too-short";
        expect(() => appConfig()).toThrow();
    });

    test("enabled auth with a valid key and CORS list is accepted", () => {
        process.env.JWT_SECRET = "a-development-key-that-is-long-enough";
        process.env.CORS_ORIGINS = "http://localhost:5173, http://localhost:3000";
        const config = appConfig();
        expect(config.authEnabled).toBe(true);
        expect(config.port).toBe(3000);
        expect(config.corsOrigins).toEqual(["http://localhost:5173", "http://localhost:3000"]);
    });

    test("AUTH_ENABLED=false needs neither key nor origins", () => {
        process.env.AUTH_ENABLED = "false";
        expect(isAuthEnabled()).toBe(false);
        const config = appConfig();
        expect(config.authEnabled).toBe(false);
        expect(config.jwtSecret).toBeUndefined();
        expect(config.databaseUrl).toBe("postgresql://user:pass@localhost:5432/kntista");
    });

    test("PORT must be an integer in the TCP range", () => {
        process.env.AUTH_ENABLED = "false";
        process.env.PORT = "70000";
        expect(() => appConfig()).toThrow();
    });

    test("invalid AUTH_ENABLED falls back to enabled", () => {
        process.env.AUTH_ENABLED = "maybe";
        expect(isAuthEnabled()).toBe(true);
    });
});
