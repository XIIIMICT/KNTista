import { randomUUID } from "node:crypto";

import { Injectable, Logger, NestMiddleware } from "@nestjs/common";

import type { NextFunctionLike, RequestLike, ResponseLike } from "./http.types";

/** Correlates every log line and error response with one incoming request. */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
    private readonly logger = new Logger("HTTP");

    use(request: RequestLike, response: ResponseLike, next: NextFunctionLike): void {
        const header = request.headers["x-request-id"];
        const requestId = typeof header === "string" && header.length > 0 ? header : randomUUID();
        request.requestId = requestId;
        response.setHeader("X-Request-Id", requestId);

        const startedAt = Date.now();
        response.on("finish", () => {
            this.logger.log(
                `${request.method} ${request.originalUrl} ${response.statusCode} ${Date.now() - startedAt}ms [${requestId}]`,
            );
        });
        next();
    }
}
