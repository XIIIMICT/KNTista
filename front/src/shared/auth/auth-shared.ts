/** Framework-free auth primitives shared by server routes, helpers and tests. */

export const ACCESS_TOKEN_COOKIE = "kntista_access_token";

export type AuthUser = {
    email: string;
    id: string;
    role: string;
};

function record(value: unknown): Record<string, unknown> | null {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}

function nonEmptyString(value: unknown): string | null {
    return typeof value === "string" && value.trim().length > 0 ? value : null;
}

/** Validate the GET /api/v1/auth/me payload at the boundary. */
export function parseAuthUser(value: unknown): AuthUser | null {
    const top = record(value);
    const id = nonEmptyString(top?.id);
    const email = nonEmptyString(top?.email);
    const role = nonEmptyString(top?.role);
    if (!id || !email || !role) return null;
    return { email, id, role };
}

export type SignInSuccess = {
    accessToken: string;
    expiresIn: number | null;
};

/** POST /api/v1/auth/sign-in returns { accessToken, expiresIn }. */
export function parseSignInSuccess(value: unknown): SignInSuccess | null {
    const top = record(value);
    const accessToken = nonEmptyString(top?.accessToken);
    if (!accessToken) return null;
    const raw = top?.expiresIn;
    const expiresIn =
        typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : null;
    return { accessToken, expiresIn };
}

export function bearerHeader(token: string | null | undefined): string | undefined {
    return token && token.trim().length > 0 ? `Bearer ${token}` : undefined;
}

/** Attributes of the same-origin, HttpOnly token cookie. */
export function accessTokenCookieOptions(
    expiresIn: number | null,
    secure: boolean = process.env.NODE_ENV === "production",
) {
    const base = {
        httpOnly: true,
        path: "/",
        sameSite: "lax" as const,
        secure,
    };
    return expiresIn !== null ? { ...base, maxAge: expiresIn } : base;
}

/** Only in-app relative paths are safe as post-login return paths. */
export function safeReturnPath(value: string | null | undefined): string | undefined {
    if (!value || !value.startsWith("/") || value.startsWith("//")) return undefined;
    if (value.includes("\\") || value.includes("\n") || value.includes("\r")) return undefined;
    return value;
}

/**
 * Localize upstream failures. Backend messages are never echoed verbatim: they
 * may describe internals or appear in a language the UI does not use.
 */
export function authErrorMessage(value: unknown): string {
    const top = record(value);
    const nested = top?.error ? record(top.error) : null;
    const message = nested?.message ?? top?.message ?? top?.error_description;
    if (typeof message !== "string" || message.trim().length === 0) {
        return "Не удалось войти. Проверьте почту и пароль.";
    }
    if (/invalid|incorrect|wrong|unauthorized|credentials|неверн|неправиль/i.test(message)) {
        return "Неверная почта или пароль.";
    }
    if (/too many|rate limit|слишком много/i.test(message)) {
        return "Слишком много попыток. Попробуйте позже.";
    }
    if (/duplicate|already exists|уже существует/i.test(message)) {
        return "Пользователь с такой почтой уже существует.";
    }
    return "Не удалось войти. Попробуйте позже.";
}

/** Forward only a safe upstream error code alongside the localized message. */
export function authErrorCode(value: unknown): string | undefined {
    const code = record(value)?.code;
    return typeof code === "string" && /^[a-z0-9_.-]+$/i.test(code) ? code : undefined;
}
