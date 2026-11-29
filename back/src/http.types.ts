/** Minimal structural types shared by HTTP middleware and the exception filter. */

export interface RequestLike {
    method?: string;
    originalUrl?: string;
    headers: Record<string, string | string[] | undefined>;
    requestId?: string;
}

export interface ResponseLike {
    statusCode: number;
    setHeader(name: string, value: string | string[]): unknown;
    on(event: "finish", listener: () => void): unknown;
    status(code: number): ResponseLike;
    json(body: unknown): ResponseLike;
}

export type NextFunctionLike = () => void;
