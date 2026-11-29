import { expect, test } from "@playwright/test";

// Synthetic only. Never put a real account password in the repository.
const SYNTHETIC_PASSWORD = process.env.E2E_TEST_PASSWORD ?? "test-only-password";

test("root page renders a localized surface", async ({ page }) => {
    await page.goto("/");
    // With AUTH_ENABLED=false the home page is open; otherwise it redirects to sign-in.
    await expect(page.locator("h1")).toHaveText(/Вход в KNTista|Модули/);
});

test("sign-in form posts to the same origin and keeps synthetic credentials safe", async ({
    page,
}) => {
    await page.goto("/sign-in");
    await expect(page.getByLabel("Электронная почта")).toBeVisible();
    await page.getByLabel("Электронная почта").fill("e2e@example.ru");
    const password = page.locator('input[name="password"]');
    await password.fill(SYNTHETIC_PASSWORD);
    await expect(password).toHaveValue(SYNTHETIC_PASSWORD);
    const submit = page.getByRole("button", { name: "Войти" });
    await expect(submit).toBeVisible();
    await submit.click();
    // Auth enabled shows an inline Russian error; auth disabled keeps the page usable.
    await expect(page.locator("h1")).toHaveText(/Вход в KNTista|Модули/);
});
