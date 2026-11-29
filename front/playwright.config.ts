import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
    testDir: "./e2e",
    testIgnore: ["**/probe/**", "**/*-probe*"],
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: 1,
    reporter: [["html", { open: "never" }], ["list"]],
    use: {
        baseURL: BASE_URL,
        trace: "on-first-retry",
        screenshot: "only-on-failure",
        video: "retain-on-failure",
        locale: "ru-RU",
    },
    projects: [
        {
            name: "smoke",
            testMatch: /(?:health|smoke|sign-in)\.spec\.ts/,
            use: { ...devices["Desktop Chrome"] },
        },
    ],
    // The stack must be running: E2E_BASE_URL=http://127.0.0.1:3000 bun run test:e2e
});
