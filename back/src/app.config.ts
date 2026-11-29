import { registerAs } from "@nestjs/config";
import Joi from "joi";

export interface AppConfig {
    port: number;
    authEnabled: boolean;
    jwtSecret?: string;
    corsOrigins: string[];
    databaseUrl: string;
}

/**
 * Bootstrap needs to know whether the authentication modules will be mounted
 * BEFORE the DI container exists. This is the only place that reads
 * AUTH_ENABLED outside DI; app.module.ts shares this helper so there is still
 * one source of truth for the flag.
 */
export function isAuthEnabled(): boolean {
    const result = Joi.boolean().validate(process.env.AUTH_ENABLED ?? "true");
    return result.error ? true : (result.value ?? true);
}

/**
 * Two Joi schemas selected by AUTH_ENABLED: the JWT key and an explicit CORS
 * allow-list are required only when auth is on, so an auth-less deployment
 * (hermetic CI stand) starts without fake credentials.
 */
function buildSchema(authEnabled: boolean) {
    const base = {
        port: Joi.number().integer().min(1).max(65535).required(),
        authEnabled: Joi.boolean().default(true),
        // HS256 requires >= 32 bytes. Never pad or hash a short secret: the
        // tokens would be signed with a different key (NestJS auth guide).
        jwtSecret: authEnabled ? Joi.string().min(32).required() : Joi.string().optional(),
        corsOrigins: Joi.array().items(Joi.string().uri()).default([]),
        databaseUrl: Joi.string().required(),
    };
    return Joi.object<AppConfig>(base);
}

const config = registerAs("app", (): AppConfig => {
    const values = {
        port: process.env.PORT,
        authEnabled: process.env.AUTH_ENABLED,
        jwtSecret: process.env.JWT_SECRET,
        corsOrigins: process.env.CORS_ORIGINS?.split(",")
            .map((origin) => origin.trim())
            .filter(Boolean),
        databaseUrl: process.env.DATABASE_URL,
    };

    const { value: authEnabled } = Joi.boolean().default(true).validate(values.authEnabled);
    const result = buildSchema(authEnabled).validate(values, {
        abortEarly: false,
        allowUnknown: false,
    });
    if (result.error) {
        throw new Error(result.error.message);
    }

    return result.value;
});

export default config;
