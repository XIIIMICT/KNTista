import { afterAll, beforeAll, describe, expect, test } from "bun:test";

import {
    Controller,
    Get,
    Module,
    RequestMethod,
    type MiddlewareConsumer,
    type NestModule,
} from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import { JoiPipeModule } from "nestjs-joi";

import { AllExceptionsFilter } from "../all-exceptions.filter";
import { HealthController } from "../health.controller";
import { RequestIdMiddleware } from "../request-id.middleware";
import { ModulesController } from "./modules.controller";
import { ModulesService } from "./modules.service";
import { ReportsController } from "./reports.controller";
import { ReportsService } from "./reports.service";

const modulesService = {
    search: () => Promise.resolve([]),
    findAll: () => Promise.resolve([]),
    insert: () => Promise.resolve({ insertedOrRestored: null }),
    updateOne: () => Promise.resolve({ updated: null }),
    deleteOne: () => Promise.resolve({ id: "id", deleted: true, mode: "hard" }),
    deleteUnused: () => Promise.resolve({ deletedRowCount: 3 }),
    updateNumbers: (ids: string[]) => Promise.resolve(ids),
};

const reportsService = {
    genReport: () => Promise.resolve(Buffer.from("docx-bytes")),
};

@Controller("errors")
class ErrorController {
    @Get("conflict")
    conflict() {
        throw Object.assign(new Error("duplicate key"), { code: "P2002" });
    }

    @Get("boom")
    boom() {
        throw new Error("database password is secret");
    }
}

@Module({
    imports: [
        JoiPipeModule.forRoot({
            pipeOpts: { defaultValidationOptions: { abortEarly: false, allowUnknown: false } },
        }),
    ],
    controllers: [ModulesController, ReportsController, HealthController, ErrorController],
    providers: [
        { provide: ModulesService, useValue: modulesService },
        { provide: ReportsService, useValue: reportsService },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
    ],
})
class TestAppModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
        consumer.apply(RequestIdMiddleware).forRoutes({ path: "*", method: RequestMethod.ALL });
    }
}

describe("controllers (no live database)", () => {
    let url: string;
    let close: () => Promise<void>;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({ imports: [TestAppModule] }).compile();
        // Same adapter as production (nestjs-testing guide).
        const app = moduleRef.createNestApplication(new NodeAdapter());
        await app.listen(0, "127.0.0.1");
        url = await app.getUrl();
        close = () => app.close();
    });

    afterAll(async () => {
        await close();
    });

    test("DELETE /modules/unused resolves to deleteUnused, not the :id route", async () => {
        const response = await fetch(`${url}/modules/unused`, { method: "DELETE" });
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ deletedRowCount: 3 });
    });

    test("DELETE /modules/:id still validates the UUID", async () => {
        const response = await fetch(`${url}/modules/not-a-uuid`, { method: "DELETE" });
        expect(response.status).toBe(400);
    });

    test("report route returns a file with a Russian month in its disposition", async () => {
        const response = await fetch(`${url}/reports/2026/2`);
        expect(response.status).toBe(200);
        const disposition = response.headers.get("content-disposition") ?? "";
        expect(decodeURIComponent(disposition.slice(disposition.indexOf("''") + 2))).toBe(
            "Февраль 2026.docx",
        );
        expect(await response.text()).toBe("docx-bytes");
    });

    test("health endpoint is public and returns ok", async () => {
        const response = await fetch(`${url}/health`);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: "ok" });
    });

    test("Prisma unique violation is mapped to a clean 409 envelope", async () => {
        const response = await fetch(`${url}/errors/conflict`);
        expect(response.status).toBe(409);
        const body = await response.json();
        expect(body.code).toBe("CONFLICT");
        expect(body.message).not.toContain("duplicate key");
        expect(body.requestId).toBeTruthy();
        expect(response.headers.get("x-request-id")).toBe(body.requestId);
    });

    test("internal errors never leak their message", async () => {
        const response = await fetch(`${url}/errors/boom`);
        expect(response.status).toBe(500);
        const body = await response.json();
        expect(body.code).toBe("INTERNAL_ERROR");
        expect(JSON.stringify(body)).not.toContain("secret");
    });
});
