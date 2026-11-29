import {
    ArgumentsHost,
    Catch,
    ExceptionFilter,
    HttpException,
    HttpStatus,
    Logger,
} from "@nestjs/common";

import type { RequestLike, ResponseLike } from "./http.types";

interface ErrorBody {
    code: string;
    message: string;
    requestId: string;
    statusCode: number;
}

function prismaCode(exception: unknown): string | undefined {
    if (typeof exception !== "object" || exception === null || !("code" in exception)) {
        return undefined;
    }
    const { code } = exception as { code?: unknown };
    return typeof code === "string" && /^P\d{4}$/.test(code) ? code : undefined;
}

/**
 * Single place that turns exceptions into the stable API error envelope.
 * Internal errors are logged with their stack but never returned to clients
 * (AUDIT N-04 / S-06).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
    private readonly logger = new Logger(AllExceptionsFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void {
        const http = host.switchToHttp();
        const response = http.getResponse<ResponseLike>();
        const request = http.getRequest<RequestLike>();
        const requestId =
            request?.requestId ??
            (request?.headers?.["x-request-id"] as string | undefined) ??
            "unknown";

        let status = HttpStatus.INTERNAL_SERVER_ERROR;
        let code = "INTERNAL_ERROR";
        let message = "Внутренняя ошибка сервера";

        switch (prismaCode(exception)) {
            case "P2002":
                status = HttpStatus.CONFLICT;
                code = "CONFLICT";
                message = "Запись с такими уникальными значениями уже существует";
                break;
            case "P2003":
                status = HttpStatus.BAD_REQUEST;
                code = "FOREIGN_KEY_VIOLATION";
                message = "Ссылка на несуществующую запись";
                break;
            case "P2025":
                status = HttpStatus.NOT_FOUND;
                code = "NOT_FOUND";
                message = "Запись не найдена";
                break;
        }

        if (status === HttpStatus.INTERNAL_SERVER_ERROR && prismaCode(exception) === undefined) {
            if (exception instanceof HttpException) {
                const payload = exception.getResponse();
                status = exception.getStatus();
                code = this.httpErrorCode(status);
                message = this.extractMessage(payload) ?? exception.message;
            } else {
                this.logger.error(
                    `Unhandled error [${requestId}]`,
                    exception instanceof Error ? exception.stack : exception,
                );
            }
        }

        const body: ErrorBody = { code, message, requestId, statusCode: status };
        if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
            this.logger.error(
                `${request.method} ${request.originalUrl} -> ${status} [${requestId}]`,
            );
        }
        response.status(status).json(body);
    }

    private httpErrorCode(status: number): string {
        if (status === HttpStatus.BAD_REQUEST) return "BAD_REQUEST";
        if (status === HttpStatus.NOT_FOUND) return "NOT_FOUND";
        if (status === HttpStatus.CONFLICT) return "CONFLICT";
        if (status === HttpStatus.UNAUTHORIZED) return "UNAUTHORIZED";
        if (status === HttpStatus.FORBIDDEN) return "FORBIDDEN";
        return "HTTP_ERROR";
    }

    private extractMessage(payload: unknown): string | undefined {
        if (typeof payload === "string") return payload;
        if (typeof payload === "object" && payload !== null && "message" in payload) {
            const { message } = payload as { message?: unknown };
            if (typeof message === "string") return message;
            if (Array.isArray(message)) return message.join("; ");
        }
        return undefined;
    }
}
