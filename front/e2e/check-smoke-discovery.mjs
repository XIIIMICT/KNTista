/**
 * Guard for the Playwright smoke project. Reads the config source and the spec
 * file names, then proves the smoke testMatch regex discovers both smoke specs.
 * This needs no running stack, unlike `playwright test --list`.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const e2eDir = dirname(fileURLToPath(import.meta.url));

export function smokeExpression(configSource) {
    const match = configSource.match(/testMatch:\s*(\/(?:[^\n]*?)\/)/);
    if (!match?.[1]) throw new Error("playwright.config.ts has no testMatch regex for smoke");
    return new RegExp(match[1].slice(1, -1));
}

export function isSmokeSpec(regex, fileName) {
    return regex.test(fileName);
}

export function checkSmokeDiscovery(configSource, fileNames) {
    const regex = smokeExpression(configSource);
    const required = ["health.spec.ts", "smoke.spec.ts"];
    const discovered = fileNames.filter((name) => isSmokeSpec(regex, name));
    const missing = required.filter((name) => !discovered.includes(name));
    if (missing.length > 0) {
        throw new Error(`smoke project does not discover: ${missing.join(", ")}`);
    }
    return discovered;
}

if (import.meta.main) {
    const config = readFileSync(join(e2eDir, "../playwright.config.ts"), "utf8");
    const specs = readdirSync(e2eDir).filter((name) => name.endsWith(".spec.ts"));
    console.log(`smoke discovery ok: ${checkSmokeDiscovery(config, specs).join(", ")}`);
}
