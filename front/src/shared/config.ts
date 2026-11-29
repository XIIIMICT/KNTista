/**
 * Server-only runtime configuration. Browser code never reads these values.
 * Auth and business routes share the NestJS global prefix and URI version.
 */

const DEFAULT_API_ORIGIN = "http://back:3000";
const DEFAULT_API_BASE_PATH = "/api/v1";

export function apiOrigin(): string {
    return (process.env.API_BASE_URL ?? DEFAULT_API_ORIGIN).replace(/\/+$/, "");
}

export function apiBasePath(): string {
    const raw = process.env.API_BASE_PATH ?? DEFAULT_API_BASE_PATH;
    const trimmed = raw.replace(/\/+$/, "");
    return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}
