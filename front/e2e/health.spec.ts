import { expect, test } from "@playwright/test";

test("frontend health endpoint returns a small JSON payload", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.ok()).toBeTruthy();
    expect(await response.json()).toEqual({ service: "kntista-front", status: "ok" });
});
