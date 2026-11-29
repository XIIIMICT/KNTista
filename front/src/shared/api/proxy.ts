/** Pure helpers for the same-origin API proxy. No framework imports. */

export function isSafePath(path: readonly string[]): boolean {
    return (
        path.length > 0 &&
        path.every(
            (segment) =>
                segment.length > 0 &&
                segment !== "." &&
                segment !== ".." &&
                !segment.includes("/") &&
                !segment.includes("\\") &&
                !segment.includes("\0"),
        )
    );
}

export function buildTargetUrl(
    origin: string,
    basePath: string,
    path: readonly string[],
    search: string,
): string {
    const suffix = search.startsWith("?") ? search : search.length > 0 ? `?${search}` : "";
    return `${origin.replace(/\/+$/, "")}${basePath}/${path.join("/")}${suffix}`;
}

export function forwardRequestHeaders(source: Headers, target: Headers): void {
    for (const name of ["accept", "content-type", "cookie", "origin", "referer"]) {
        const value = source.get(name);
        if (value) target.set(name, value);
    }
}

export function forwardResponseHeaders(source: Headers, target: Headers): void {
    const contentType = source.get("content-type");
    if (contentType) target.set("content-type", contentType);

    for (const name of ["cache-control", "content-disposition", "etag", "x-request-id"]) {
        const value = source.get(name);
        if (value) target.set(name, value);
    }

    // Keep every cookie from the backend; a single get() would drop all but the first.
    for (const value of source.getSetCookie()) target.append("set-cookie", value);
}

export function proxyError(): Response {
    return Response.json(
        { code: "backend_unavailable", message: "Сервер временно недоступен. Попробуйте позже." },
        { status: 502 },
    );
}
