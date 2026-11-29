/** Typed HTTP failures. A failed response is an error, never an empty success value. */

export class ApiError extends Error {
    readonly status: number;
    readonly code: string | undefined;

    constructor(status: number, message: string, code?: string) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
    }
}

export function isApiError(value: unknown): value is ApiError {
    return value instanceof ApiError;
}

function fallbackMessage(status: number): string {
    if (status === 0) return "Не удалось связаться с сервером.";
    if (status === 401) return "Для просмотра данных нужно войти в систему.";
    if (status === 403) return "У вас нет доступа к этим данным.";
    if (status === 404) return "Запрошенные данные не найдены.";
    if (status >= 500) return "Сервер временно недоступен. Попробуйте позже.";
    return "Не удалось выполнить запрос.";
}

function record(value: unknown): Record<string, unknown> | null {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}

function messageFrom(payload: unknown): string | undefined {
    const top = record(payload);
    if (!top) return undefined;

    const direct = top.message ?? top.detail ?? top.error_description;
    if (typeof direct === "string" && direct.trim().length > 0) return direct;

    const nested = record(top.error);
    if (nested) {
        const nestedMessage = nested.message ?? nested.detail;
        if (typeof nestedMessage === "string" && nestedMessage.trim().length > 0) {
            return nestedMessage;
        }
    }
    if (Array.isArray(top.message)) {
        const first = top.message.find((item) => typeof item === "string");
        if (typeof first === "string" && first.trim().length > 0) return first;
    }
    return undefined;
}

function codeFrom(payload: unknown): string | undefined {
    const top = record(payload);
    const code = top?.code;
    return typeof code === "string" && code.length > 0 ? code : undefined;
}

/** Read a safe, Russian, user-facing message from any response body shape. */
export async function readApiError(response: Response): Promise<ApiError> {
    let payload: unknown;
    try {
        payload = await response.json();
    } catch {
        return new ApiError(response.status, fallbackMessage(response.status));
    }
    return new ApiError(
        response.status,
        messageFrom(payload) ?? fallbackMessage(response.status),
        codeFrom(payload),
    );
}

export function errorMessage(value: unknown, fallback: string): string {
    if (isApiError(value)) return value.message;
    return fallback;
}
