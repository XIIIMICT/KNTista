import { describe, expect, test } from "bun:test";

import { ApiError, errorMessage, isApiError, readApiError } from "../api-error";

function response(body: string | null, status: number): Response {
    return new Response(body, {
        headers: { "content-type": "application/json" },
        status,
    });
}

describe("readApiError", () => {
    test("uses the Nest error envelope message and code", async () => {
        const error = await readApiError(
            response(JSON.stringify({ code: "forbidden", message: "Доступ запрещён" }), 403),
        );
        expect(error.status).toBe(403);
        expect(error.code).toBe("forbidden");
        expect(error.message).toBe("Доступ запрещён");
    });

    test("reads nested error envelopes", async () => {
        const error = await readApiError(
            response(JSON.stringify({ error: { message: "Invalid email or password" } }), 401),
        );
        expect(error.status).toBe(401);
        expect(error.message).toBe("Invalid email or password");
    });

    test("reads the first validation message from an array", async () => {
        const error = await readApiError(
            response(JSON.stringify({ message: ["Некорректный адрес", "Другое"] }), 400),
        );
        expect(error.message).toBe("Некорректный адрес");
    });

    test("falls back to a Russian status message for invalid or empty bodies", async () => {
        expect((await readApiError(response("not json", 502))).message).toContain("Сервер");
        expect((await readApiError(response("{}", 500))).message).toContain("Сервер");
        expect((await readApiError(response("{}", 401))).message).toContain("войти");
        expect((await readApiError(response("{}", 404))).message).toContain("не найдены");
    });
});

describe("error helpers", () => {
    test("isApiError distinguishes typed failures", () => {
        expect(isApiError(new ApiError(500, "boom"))).toBe(true);
        expect(isApiError(new Error("boom"))).toBe(false);
    });

    test("errorMessage never echoes unknown values", () => {
        expect(errorMessage(new ApiError(400, "Проверьте данные"), "По умолчанию")).toBe(
            "Проверьте данные",
        );
        expect(errorMessage({ secret: "token" }, "По умолчанию")).toBe("По умолчанию");
    });
});
