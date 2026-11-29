import { ApiError, readApiError } from "./api-error";

function isAbort(value: unknown): boolean {
    return value instanceof DOMException && value.name === "AbortError";
}

/** JSON fetch with typed failures. Network errors never become an empty array. */
export async function fetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
        response = await fetch(url, {
            ...init,
            cache: "no-store",
            credentials: "same-origin",
        });
    } catch (reason) {
        if (isAbort(reason)) throw reason;
        throw new ApiError(0, "Не удалось связаться с сервером.");
    }

    if (!response.ok) throw await readApiError(response);

    try {
        return (await response.json()) as T;
    } catch {
        throw new ApiError(response.status, "Сервер вернул ответ в неожиданном формате.");
    }
}
