import { writeFile } from "node:fs/promises";

import { TokenService } from "@nestjs/authentication";
import { Module, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NodeAdapter } from "@nestjs/platform-node";
import { SwaggerModule } from "@nestjs/swagger";

import { EventTypesController } from "./activity/event-types.controller";
import { EventTypesService } from "./activity/event-types.service";
import { EventsController } from "./activity/events.controller";
import { EventsService } from "./activity/events.service";
import { LocationsController } from "./activity/locations.controller";
import { LocationsService } from "./activity/locations.service";
import { ModulesController } from "./activity/modules.controller";
import { ModulesService } from "./activity/modules.service";
import { ReportsController } from "./activity/reports.controller";
import { ReportsService } from "./activity/reports.service";
import { ResponsiblePersonsController } from "./activity/responsible-persons.controller";
import { ResponsiblePersonsService } from "./activity/responsible-persons.service";
import { AuthController, MeController } from "./auth/auth.controller";
import { CredentialsService } from "./auth/credentials.service";
import { HealthController } from "./health.controller";
import { PrismaService } from "./prisma.service";
import { createSwaggerConfig } from "./swagger.config";

// A documentation-only application context: controllers are real (so their
// routes and DTO metadata are real) while every service is a stub. No database,
// no auth, no network listener — the exporter is safe to run in CI.
const serviceTokens = [
    PrismaService,
    ModulesService,
    ResponsiblePersonsService,
    EventTypesService,
    LocationsService,
    EventsService,
    ReportsService,
];

@Module({
    controllers: [
        HealthController,
        AuthController,
        MeController,
        ModulesController,
        ResponsiblePersonsController,
        EventTypesController,
        LocationsController,
        EventsController,
        ReportsController,
    ],
    providers: [
        ...serviceTokens.map((provide) => ({ provide, useValue: {} })),
        { provide: CredentialsService, useValue: {} },
        { provide: TokenService, useValue: {} },
    ],
})
class OpenApiModule {}

async function main(): Promise<void> {
    const app = await NestFactory.create(OpenApiModule, new NodeAdapter(), { logger: false });
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
    app.setGlobalPrefix("api");

    const document = SwaggerModule.createDocument(app, createSwaggerConfig());
    await app.close();

    const json = `${JSON.stringify(document, null, 2)}\n`;
    const outputPath = process.argv[2];
    if (outputPath) {
        await writeFile(outputPath, json, "utf8");
    } else {
        process.stdout.write(json);
    }
}

void main();
