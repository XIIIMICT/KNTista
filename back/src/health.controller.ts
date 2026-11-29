import { Public } from "@nestjs/authentication";
import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";

/** Liveness probe served at /api/v1/health; never touches the database. */
@Public()
@SkipThrottle()
@Controller("health")
export class HealthController {
    @ApiOperation({ summary: "Liveness probe" })
    @ApiOkResponse({ example: { status: "ok" } })
    @Get()
    check() {
        return { status: "ok" };
    }
}
