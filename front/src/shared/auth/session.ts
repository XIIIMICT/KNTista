import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { apiBasePath, apiOrigin } from "@/shared/config";

import { ACCESS_TOKEN_COOKIE, parseAuthUser, type AuthUser } from "./auth-shared";

/** Read the bearer token from the HttpOnly cookie. Server-only: no browser storage. */
export async function getAccessToken(): Promise<string | null> {
    const store = await cookies();
    const value = store.get(ACCESS_TOKEN_COOKIE)?.value;
    return value && value.trim().length > 0 ? value : null;
}

async function fetchCurrentUser(token: string): Promise<AuthUser | null> {
    try {
        const response = await fetch(`${apiOrigin()}${apiBasePath()}/auth/me`, {
            cache: "no-store",
            headers: { accept: "application/json", authorization: `Bearer ${token}` },
        });
        if (!response.ok) return null;
        return parseAuthUser(await response.json());
    } catch {
        return null;
    }
}

/** Resolve the current user from GET /api/v1/auth/me; null without a valid token. */
export async function getCurrentUser(): Promise<AuthUser | null> {
    const token = await getAccessToken();
    return token ? fetchCurrentUser(token) : null;
}

/**
 * CI boots the backend with AUTH_ENABLED=false: business routes stay open and
 * no token exists. A lightweight probe of one such route reflects runtime
 * state; NEXT_PUBLIC_* flags are baked at build time and are not passed to the
 * front container by the CI stack. Keep the probe server-side.
 */
export async function isBackendAuthDisabled(): Promise<boolean> {
    try {
        const response = await fetch(`${apiOrigin()}${apiBasePath()}/modules/event-stats`, {
            cache: "no-store",
            headers: { accept: "application/json" },
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** Guard for protected pages/layouts. Returns null only when backend auth is off. */
export async function requireUser(): Promise<AuthUser | null> {
    const token = await getAccessToken();
    if (token) {
        const user = await fetchCurrentUser(token);
        if (!user) redirect("/sign-in");
        return user;
    }
    if (await isBackendAuthDisabled()) return null;
    redirect("/sign-in");
}
