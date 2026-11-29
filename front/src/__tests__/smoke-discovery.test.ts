import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
    checkSmokeDiscovery,
    isSmokeSpec,
    smokeExpression,
} from "../../e2e/check-smoke-discovery.mjs";

const config = readFileSync(join(process.cwd(), "playwright.config.ts"), "utf8");

describe("smoke discovery guard", () => {
    test("parses the smoke project regex from the real config", () => {
        expect(isSmokeSpec(smokeExpression(config), "health.spec.ts")).toBe(true);
        expect(isSmokeSpec(smokeExpression(config), "smoke.spec.ts")).toBe(true);
    });

    test("discovers both required specs and no unrelated files", () => {
        expect(
            checkSmokeDiscovery(config, ["health.spec.ts", "smoke.spec.ts", "other.spec.ts"]),
        ).toEqual(["health.spec.ts", "smoke.spec.ts"]);
    });

    test("fails when a required spec is excluded", () => {
        expect(() => checkSmokeDiscovery(config, ["health.spec.ts"])).toThrow(/smoke\.spec\.ts/);
    });

    test("fails when the config has no smoke regex", () => {
        expect(() => smokeExpression("export default {};")).toThrow(/testMatch/);
    });
});
