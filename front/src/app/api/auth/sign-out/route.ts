import { NextResponse } from "next/server";

import { ACCESS_TOKEN_COOKIE, accessTokenCookieOptions } from "@/shared/auth/auth-shared";

export const dynamic = "force-dynamic";

/** Clear the HttpOnly token cookie on the same origin. */
export async function POST(): Promise<Response> {
    const response = NextResponse.json({ ok: true });
    response.cookies.set(ACCESS_TOKEN_COOKIE, "", {
        ...accessTokenCookieOptions(null),
        maxAge: 0,
    });
    return response;
}
