import { ConsoleLogger, INestApplication, VersioningType } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { NodeAdapter } from "@nestjs/platform-node";
import { SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";

import { AppModule } from "./app.module";
import { createSwaggerConfig } from "./swagger.config";

/** Shared by bootstrap and tests: the testing app does not run main.ts. */
export function configureApp(app: INestApplication, config: ConfigService): void {
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });

    // No route needs an exclusion from the global prefix: auth lives under
    // /api/v1/auth, and the unversioned liveness probe is mounted separately.
    app.setGlobalPrefix("api");

    app.use(helmet());
    app.enableCors({
        origin: config.get<string[]>("app.corsOrigins") ?? [],
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    });
    app.enableShutdownHooks();
}

async function bootstrap(): Promise<void> {
    const app = await NestFactory.create(AppModule, new NodeAdapter(), {
        logger: new ConsoleLogger({
            json: true,
            logLevels: ["log", "warn", "error", "fatal"],
            redact: ["password", "authorization", "accessToken", "passwordHash"],
        }),
    });
    const config = app.get(ConfigService);
    configureApp(app, config);

    SwaggerModule.setup("docs", app, () =>
        SwaggerModule.createDocument(app, createSwaggerConfig()),
    );

    // Unversioned liveness probe for Compose/healthchecks.
    app.getHttpAdapter().get("/health", (_request, response) => {
        response.status(200).json({ status: "ok" });
    });

    // Keep idle connections longer than a load balancer that reuses them.
    const server = app.getHttpServer();
    if (server && "keepAliveTimeout" in server) {
        server.keepAliveTimeout = 65_000;
        server.headersTimeout = 66_000;
    }

    await app.listen(config.getOrThrow<number>("app.port"), "0.0.0.0");
}

void bootstrap();
