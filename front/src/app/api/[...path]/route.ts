import { cookies } from "next/headers";

import {
    buildTargetUrl,
    forwardRequestHeaders,
    forwardResponseHeaders,
    isSafePath,
    proxyError,
} from "@/shared/api/proxy";
import { ACCESS_TOKEN_COOKIE, bearerHeader } from "@/shared/auth/auth-shared";
import { apiBasePath, apiOrigin } from "@/shared/config";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: RouteContext): Promise<Response> {
    const { path } = await context.params;
    if (!isSafePath(path)) {
        return Response.json(
            { code: "invalid_path", message: "Некорректный адрес запроса." },
            { status: 400 },
        );
    }

    const url = new URL(request.url);
    const target = buildTargetUrl(apiOrigin(), apiBasePath(), path, url.search);
    const headers = new Headers();
    forwardRequestHeaders(request.headers, headers);

    // Bearer tokens are issued by our own /api/auth/sign-in route into an
    // HttpOnly cookie. Never accept a client-supplied Authorization header here.
    const store = await cookies();
    const authorization = bearerHeader(store.get(ACCESS_TOKEN_COOKIE)?.value);
    if (authorization) headers.set("authorization", authorization);

    const init: RequestInit = {
        cache: "no-store",
        headers,
        method: request.method,
        signal: request.signal,
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = await request.arrayBuffer();
    }

    try {
        const response = await fetch(target, init);
        const responseHeaders = new Headers();
        forwardResponseHeaders(response.headers, responseHeaders);
        return new Response(response.body, {
            headers: responseHeaders,
            status: response.status,
            statusText: response.statusText,
        });
    } catch {
        return proxyError();
    }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;

export const dynamic = "force-dynamic";
