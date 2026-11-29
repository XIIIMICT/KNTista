import { describe, expect, test } from "bun:test";

import {
    ACCESS_TOKEN_COOKIE,
    accessTokenCookieOptions,
    authErrorCode,
    authErrorMessage,
    bearerHeader,
    parseAuthUser,
    parseSignInSuccess,
    safeReturnPath,
} from "../auth-shared";

const user = { email: "user@example.ru", id: "u1", role: "USER" };

describe("parseAuthUser", () => {
    test("accepts a /auth/me payload", () => {
        expect(parseAuthUser(user)).toEqual(user);
    });

    test.each([null, undefined, {}, { email: user.email, id: user.id }, { ...user, role: 7 }])(
        "rejects incomplete payload %#",
        (value) => {
            expect(parseAuthUser(value)).toBeNull();
        },
    );
});

describe("parseSignInSuccess", () => {
    test("accepts a token and a positive expiry", () => {
        expect(parseSignInSuccess({ accessToken: "jwt", expiresIn: 3600.9 })).toEqual({
            accessToken: "jwt",
            expiresIn: 3600,
        });
    });

    test.each([null, {}, { accessToken: 7 }])(
        "rejects a malformed sign-in response %#",
        (value) => {
            expect(parseSignInSuccess(value)).toBeNull();
        },
    );

    test("keeps a token when the expiry is missing or malformed", () => {
        expect(parseSignInSuccess({ accessToken: "jwt" })).toEqual({
            accessToken: "jwt",
            expiresIn: null,
        });
        expect(parseSignInSuccess({ accessToken: "jwt", expiresIn: "3600" })).toEqual({
            accessToken: "jwt",
            expiresIn: null,
        });
    });
});

describe("bearer and cookie helpers", () => {
    test("builds a bearer header only for a non-empty token", () => {
        expect(bearerHeader("jwt")).toBe("Bearer jwt");
        expect(bearerHeader("")).toBeUndefined();
        expect(bearerHeader(null)).toBeUndefined();
    });

    test("cookie is HttpOnly, SameSite=Lax and Secure in production only", () => {
        expect(ACCESS_TOKEN_COOKIE).toBe("kntista_access_token");
        expect(accessTokenCookieOptions(null, false)).toEqual({
            httpOnly: true,
            path: "/",
            sameSite: "lax",
            secure: false,
        });
        expect(accessTokenCookieOptions(60, true)).toEqual({
            httpOnly: true,
            maxAge: 60,
            path: "/",
            sameSite: "lax",
            secure: true,
        });
    });
});

describe("auth error helpers", () => {
    test("localizes Nest error envelopes without echoing backend details", () => {
        expect(authErrorMessage({ code: "unauthorized", message: "Invalid credentials" })).toBe(
            "Неверная почта или пароль.",
        );
        expect(authErrorMessage({ message: "Too many requests" })).toContain(
            "Слишком много попыток",
        );
        expect(authErrorMessage({ error: { message: "duplicate email" } })).toContain(
            "уже существует",
        );
        expect(authErrorMessage({ message: "BOOM password=secret" })).toBe(
            "Не удалось войти. Попробуйте позже.",
        );
        expect(authErrorMessage(null)).toContain("Проверьте почту");
    });

    test("forwards only a safe upstream error code", () => {
        expect(authErrorCode({ code: "invalid_credentials" })).toBe("invalid_credentials");
        expect(authErrorCode({ code: "<script>" })).toBeUndefined();
    });

    test("safeReturnPath accepts only in-app relative paths", () => {
        expect(safeReturnPath("/")).toBe("/");
        expect(safeReturnPath("/modules?sort=name")).toBe("/modules?sort=name");
        for (const bad of [null, undefined, "", "https://evil.ru", "//evil.ru", "/\\evil", "/\n"]) {
            expect(safeReturnPath(bad)).toBeUndefined();
        }
    });
});
