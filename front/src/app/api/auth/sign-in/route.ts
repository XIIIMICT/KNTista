import { NextResponse } from "next/server";

import {
    ACCESS_TOKEN_COOKIE,
    accessTokenCookieOptions,
    authErrorCode,
    authErrorMessage,
    parseSignInSuccess,
} from "@/shared/auth/auth-shared";
import { apiBasePath, apiOrigin } from "@/shared/config";

export const dynamic = "force-dynamic";

type Credentials = { email: string; password: string };

function readCredentials(value: unknown): Credentials | null {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const record = value as Record<string, unknown>;
    if (typeof record.email !== "string" || typeof record.password !== "string") return null;
    const email = record.email.trim();
    if (email.length === 0 || record.password.length === 0) return null;
    return { email, password: record.password };
}

/** Same-origin sign-in: the token stays in an HttpOnly cookie, never in the browser. */
export async function POST(request: Request): Promise<Response> {
    let payload: unknown;
    try {
        payload = await request.json();
    } catch {
        return Response.json({ message: "Некорректные данные запроса." }, { status: 400 });
    }

    const credentials = readCredentials(payload);
    if (!credentials) {
        return Response.json({ message: "Укажите почту и пароль." }, { status: 400 });
    }

    let upstream: Response;
    try {
        upstream = await fetch(`${apiOrigin()}${apiBasePath()}/auth/sign-in`, {
            body: JSON.stringify(credentials),
            cache: "no-store",
            headers: { accept: "application/json", "content-type": "application/json" },
            method: "POST",
            signal: request.signal,
        });
    } catch {
        return Response.json(
            { message: "Сервер временно недоступен. Попробуйте позже." },
            { status: 502 },
        );
    }

    if (!upstream.ok) {
        let errorBody: unknown = null;
        try {
            errorBody = await upstream.json();
        } catch {
            // Keep the generic Russian message when the backend body is unusable.
        }
        return Response.json(
            {
                code: authErrorCode(errorBody) ?? "sign_in_failed",
                message: authErrorMessage(errorBody),
            },
            { status: upstream.status },
        );
    }

    let successBody: unknown;
    try {
        successBody = await upstream.json();
    } catch {
        return Response.json(
            { message: "Сервер вернул ответ в неожиданном формате." },
            { status: 502 },
        );
    }
    const session = parseSignInSuccess(successBody);
    if (!session) {
        return Response.json(
            { message: "Сервер вернул ответ в неожиданном формате." },
            { status: 502 },
        );
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(
        ACCESS_TOKEN_COOKIE,
        session.accessToken,
        accessTokenCookieOptions(session.expiresIn),
    );
    return response;
}
